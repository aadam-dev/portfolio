import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { settings } from "@/db/schema";
import { homesConfigured, links, listHomes, listPlans, type Plan } from "./homes";
import { notify } from "./notify";

/**
 * The safety net behind /api/homes/event. Homes tells the Office about each plan and comment as it
 * happens; this looks for any that never got through, or came in before the Office kept alerts.
 * Every one has a tag, so nothing is announced twice.
 */
const KEY = "homes_checked";
const EVERY = 6; // hours: each look lists homes' storage, which is metered
const REACH = 60 * 864e5; // younger than the 90 days notices are kept, or old news would come back

export const planNotice = (p: Pick<Plan, "id" | "name" | "unfinished"> & { files: number }, sent?: string) => ({
  kind: "homes" as const,
  site: "homes" as const,
  title: p.unfinished ? `${p.name || "Someone"} tried to send a plan` : `New plan from ${p.name || "someone"}`,
  body: `${sent ? `${p.unfinished ? "Started" : "Sent"} ${sent}. ` : ""}${p.unfinished ? "The upload didn't finish. Their contact details are here." : `${p.files} file${p.files === 1 ? "" : "s"} to build from.`}`,
  href: `/office/homes/plans/${p.id}`,
  // its own tag, so finishing the upload later is still news
  tag: `plan:${p.id}${p.unfinished ? ":unfinished" : ""}`,
  once: true,
});
export const commentTag = (slug: string, ms: number) => `comment:${slug}:${ms}`;

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Accra" });

let next = 0; // spares the database a write on every beacon

/** Announce what was missed. Answers with how many plans are waiting to be looked at, or null if it didn't look. */
export async function catchUp(store: Db, force = false): Promise<number | null> {
  if (!homesConfigured() || (!force && Date.now() < next)) return null;
  next = Date.now() + 10 * 60e3;
  const [mine] = await store
    .insert(settings)
    .values({ key: KEY, value: "1" })
    .onConflictDoUpdate({ target: settings.key, set: { updatedAt: sql`now()` }, setWhere: force ? undefined : sql`${settings.updatedAt} < now() - make_interval(hours => ${EVERY})` })
    .returning({ key: settings.key });
  if (!mine) return null;
  const [p, h, seen] = await Promise.all([listPlans(), listHomes(), links(store)]);
  const recent = (iso: string) => Date.now() - Date.parse(iso) < REACH;
  let kept = p.ok && h.ok;
  const fresh = p.ok ? p.data.plans.filter((x) => x.status === "new") : [];
  for (const x of fresh.filter((x) => recent(x.at)).reverse()) kept = (await notify(planNotice({ ...x, files: x.files.length }, day(x.at)))) && kept;
  for (const x of h.ok ? h.data.homes : []) {
    const read = seen.get(x.slug)?.commentsReadAt;
    for (const at of x.comments.filter((at) => recent(at) && (!read || new Date(at) > read)).sort())
      kept = (await notify({ kind: "homes", site: "homes", title: `New comment on ${x.name}`, body: `Left on ${day(at)}.`, href: `/office/homes/${x.slug}`, tag: commentTag(x.slug, Date.parse(at)), once: true })) && kept;
  }
  // homes didn't answer, or something couldn't be kept: look again in half an hour
  if (!kept) await store.update(settings).set({ updatedAt: sql`now() - make_interval(hours => ${EVERY}, mins => -30)` }).where(eq(settings.key, KEY));
  return p.ok ? fresh.length : null;
}
