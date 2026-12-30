import "server-only";
import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { db, type Db } from "@/db";
import { notices, pushDevices, settings, type NoticeKind } from "@/db/schema";
import { epoch } from "./auth";
import type { Site } from "./sites";
import { VISIT_CAP } from "./telegram";

/**
 * The Office's own notifications: every update that goes to Telegram is also
 * kept here as read or unread, and pushed to the devices with alerts on. The
 * payload is encrypted for the device, so Apple's or Google's push service
 * can't read it.
 */

const KEYS = "push_keys";
const VISITS = "push_visits";
const SUBJECT = "https://aadambuilds.dev";

type Keys = { publicKey: string; privateKey: string };
type Device = Pick<typeof pushDevices.$inferSelect, "id" | "endpoint" | "p256dh" | "auth">;

/** This site's push keys, made once and kept with the settings. New keys would switch every device off. */
async function keys(store: Db): Promise<Keys> {
  const read = async () => (await store.select().from(settings).where(eq(settings.key, KEYS)).limit(1))[0];
  let row = await read();
  if (!row) {
    await store.insert(settings).values({ key: KEYS, value: JSON.stringify(generateVAPIDKeys()) }).onConflictDoNothing();
    row = await read();
  }
  return JSON.parse(row.value);
}
export const pushKey = async (store: Db) => (await keys(store)).publicKey;

export async function unread(store: Db) {
  const [r] = await store.select({ n: sql<number>`count(*)::int` }).from(notices).where(isNull(notices.readAt));
  return r?.n ?? 0;
}

/** The last 100, and anything older that is still unread, or its number could never clear. */
export const latest = (store: Db) =>
  store
    .select()
    .from(notices)
    .where(or(isNull(notices.readAt), inArray(notices.id, store.select({ id: notices.id }).from(notices).orderBy(desc(notices.at), desc(notices.id)).limit(100))))
    .orderBy(desc(notices.at), desc(notices.id))
    .limit(1000);

/** Read only the notices that were on the page. Older unread rows stay unread. */
export async function readIds(store: Db, ids: number[]) {
  const clean = ids.filter((id) => Number.isSafeInteger(id) && id > 0);
  if (clean.length) await store.update(notices).set({ readAt: sql`now()` }).where(and(inArray(notices.id, clean), isNull(notices.readAt)));
  return unread(store);
}

export async function readOne(store: Db, id: number) {
  const [row] = await store.update(notices).set({ readAt: sql`coalesce(${notices.readAt}, now())` }).where(eq(notices.id, id)).returning({ href: notices.href });
  return row?.href ?? null;
}

/** Whether every new visit is a notification, or only the notable ones. */
export async function visitsOn(store: Db) {
  const [row] = await store.select().from(settings).where(eq(settings.key, VISITS)).limit(1);
  return row?.value !== "off";
}
export async function setVisitsOn(store: Db, on: boolean) {
  const value = on ? "on" : "off";
  await store.insert(settings).values({ key: VISITS, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: sql`now()` } });
}

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/** Send to some devices, and forget the ones that switched alerts off or removed the app. */
export async function push(store: Db, to: Device[], n: { id?: number; title: string; body: string; tag?: string; quiet?: boolean }) {
  if (!to.length) return 0;
  const vapidDetails = { subject: SUBJECT, ...(await keys(store)) };
  const payload = JSON.stringify({ ...n, unread: await unread(store) });
  const gone: number[] = [];
  let sent = 0;
  await Promise.all(
    to.map(async (d) => {
      try {
        await sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { vapidDetails, TTL: n.quiet ? 3600 : 86_400, urgency: n.quiet ? "normal" : "high", timeout: 8000 });
        sent += 1;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(d.id);
        else console.error("[push] send failed", status ?? (e as Error).message);
      }
    }),
  );
  if (gone.length) await store.delete(pushDevices).where(inArray(pushDevices.id, gone));
  return sent;
}

/**
 * Keep a notification and push it. Never throws: whatever caused it has already happened.
 * `once`: a second one with the same tag changes nothing. Answers whether it is kept.
 */
export async function notify(n: { kind: NoticeKind; site?: Site; title: string; body?: string; href: string; tag?: string; once?: boolean }): Promise<boolean> {
  try {
    const store = await db();
    if (!store) return false;
    const row = { kind: n.kind, site: n.site ?? "main", title: cut(n.title, 140), body: cut(n.body ?? "", 300), href: n.href, tag: n.tag ?? null };
    const quiet = n.kind === "visit";
    if (quiet && !(await visitsOn(store))) return false;
    // a busy hour, or a flood, must not bury everything else: past the limit, visits are only in Site
    if (quiet || n.kind === "notable") {
      const [r] = await store
        .select({ n: sql<number>`count(*)::int` })
        .from(notices)
        .where(sql`${notices.at} > now() - interval '1 hour' and ${notices.kind} in ('visit','notable') and ${notices.site} = ${row.site}`);
      if ((r?.n ?? 0) >= VISIT_CAP * (quiet ? 1 : 2)) return false;
    }
    const insert = store.insert(notices).values(row);
    const [made] = await (quiet || n.once
      ? insert.onConflictDoNothing()
      : // fresh news about the same thing: one line, newest again and unread again
        insert.onConflictDoUpdate({ target: notices.tag, set: { at: sql`now()`, kind: row.kind, title: row.title, body: row.body, href: row.href, readAt: null } })
    ).returning({ id: notices.id });
    if (!made) return !!n.once; // already told
    const to = await store.select().from(pushDevices).where(eq(pushDevices.epoch, await epoch()));
    await push(store, to, { id: made.id, title: row.title, body: row.body, tag: n.tag, quiet });
    return true;
  } catch (e) {
    console.error("[notify] failed", e);
    return false;
  }
}

/** Notifications are kept for 90 days. */
export async function tidyNotices() {
  const store = await db();
  await store?.delete(notices).where(sql`${notices.at} < now() - interval '90 days'`).catch(() => {});
}
