"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { items, messages, settings } from "@/db/schema";
import { changeCode, checkCode, COOKIE, cookieOptions, issue, lockState, noteAttempt, officeConfigured, signedIn, SITE_WIDE } from "@/lib/office/auth";
import { createItem, deleteItem, getEvents, logEvent, moveItem, updateItem } from "@/lib/office/items";
import { cleanLayout, DESK_KEY, noteTitle, type NoteDesk } from "@/lib/office/desk";
import { AGENCY_NEXT, isKind, KINDS } from "@/lib/office/kinds";
import { newGrad } from "@/lib/office/seed";
import { notify } from "@/lib/office/notify";
import { frame, line, recentChats, saveChat, send } from "@/lib/office/telegram";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Vercel sets x-real-ip itself; x-forwarded-for is the fallback off Vercel
const ipOf = async () => {
  const h = await headers();
  return h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
};
async function guard() {
  if (!(await signedIn())) redirect("/office/login");
  const store = await db();
  if (!store) throw new Error("The database is not connected.");
  return store;
}
const refresh = () => revalidatePath("/office", "layout");

export async function login(_: unknown, form: FormData) {
  if (!officeConfigured()) return { error: "The Office is not set up yet: OFFICE_CODE and SESSION_SECRET are needed in Vercel." };
  const ip = await ipOf();
  const lock = await lockState(ip);
  if (lock.locked) return { error: lock.everyone ? "Too many wrong codes. Sign-in is paused for an hour." : `Too many wrong codes. Try again in ${lock.minutes} minute${lock.minutes === 1 ? "" : "s"}.` };
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (!(await checkCode(code))) {
    await wait(900);
    const fails = await noteAttempt(ip, false);
    if (fails === SITE_WIDE) {
      await send(frame("test", [`${SITE_WIDE} wrong Office codes in the last hour. Sign-in is paused for an hour.`, line("Last from", ip ?? "unknown")], "🔒 Office sign-in paused")).catch(() => {});
      await notify({ kind: "security", title: "Office sign-in paused for an hour", body: `${SITE_WIDE} wrong codes in the last hour.`, href: "/office/settings" });
    }
    const left = (lock.triesLeft ?? 5) - 1;
    return { error: left > 0 ? `That code is not right. ${left} ${left === 1 ? "try" : "tries"} left.` : "That code is not right. Sign-in is locked for 15 minutes." };
  }
  await noteAttempt(ip, true);
  const c = await issue();
  (await cookies()).set(COOKIE, c.value, cookieOptions(c.maxAge));
  redirect("/office");
}

export async function logout() {
  (await cookies()).delete({ name: COOKIE, path: "/office" });
  redirect("/office/login");
}

export async function setCode(_: unknown, form: FormData) {
  if (!(await signedIn())) redirect("/office/login");
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next !== String(form.get("confirm") ?? "")) return { error: "The new codes don't match." };
  if (!(await checkCode(current))) {
    await wait(900);
    return { error: "The current code is not right." };
  }
  const r = await changeCode(next);
  if (!r.ok) return { error: r.error };
  // this browser stays signed in under the new code; every other device is signed out
  const c = await issue();
  (await cookies()).set(COOKIE, c.value, cookieOptions(c.maxAge));
  return { ok: "Code changed. Other devices are signed out." };
}

/* ------------------------------------------------------------------ items */

export interface ItemInput {
  id?: number;
  kind: string;
  title?: string;
  status?: string;
  due?: string | null;
  projectId?: number | null;
  priority?: number;
  data?: Record<string, unknown>;
}

export async function saveItem(v: ItemInput) {
  const store = await guard();
  if (!isKind(v.kind)) throw new Error("Unknown kind");
  const due = v.due && /^\d{4}-\d{2}-\d{2}$/.test(v.due) ? v.due : v.due === "" ? null : undefined;
  if (v.id) {
    const row = await updateItem(store, v.id, { title: v.title, status: v.status, due, projectId: v.projectId, priority: v.priority, data: v.data });
    refresh();
    return row;
  }
  const title = (v.title ?? "").trim();
  if (!title) throw new Error("A title is needed");
  const data = v.kind === "grad" && !v.data?.checklist ? { ...newGrad(), ...(v.data ?? {}) } : v.data;
  const row = await createItem(store, v.kind, { title, status: v.status, due: due ?? null, projectId: v.projectId ?? null, priority: v.priority, data });
  refresh();
  return row;
}

export async function moveCard(id: number, status: string, before: number | null, after: number | null) {
  const store = await guard();
  await moveItem(store, id, status, before, after);
  refresh();
}

export async function removeItem(id: number) {
  const store = await guard();
  await deleteItem(store, id);
  refresh();
}

export async function itemHistory(id: number) {
  const store = await guard();
  return (await getEvents(store, id)).map((e) => ({ at: e.at.toISOString(), text: e.text }));
}

/* ------------------------------------------------------------------ the desk */

/** Where the widgets and stickers sit. Called often while arranging, so it does not re-render the page. */
export async function saveDesk(layout: unknown) {
  const store = await guard();
  const value = JSON.stringify(cleanLayout(layout));
  await store.insert(settings).values({ key: DESK_KEY, value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: sql`now()` } });
}

/**
 * A sticky note: its text and where it sits. The first line is the title.
 * Quiet by default (the desk already shows the change); pass refresh when
 * the note was made somewhere else and the desk needs to hear about it.
 */
export async function saveNote(v: { id?: number; text?: string; desk?: Partial<NoteDesk> }, opts?: { refresh?: boolean }) {
  const store = await guard();
  const patch: { title?: string; data: Record<string, unknown> } = { data: {} };
  if (v.text !== undefined) {
    const text = String(v.text).slice(0, 8000);
    patch.title = noteTitle(text);
    patch.data.body = text;
  }
  if (v.id) {
    const [cur] = await store.select().from(items).where(and(eq(items.id, v.id), eq(items.kind, "note"))).limit(1);
    if (!cur) return null;
    if (v.desk) patch.data.desk = { ...((cur.data as { desk?: NoteDesk }).desk ?? {}), ...v.desk };
    await updateItem(store, v.id, patch);
    if (opts?.refresh) refresh();
    return { id: v.id };
  }
  if (v.desk) patch.data.desk = v.desk;
  const row = await createItem(store, "note", { title: patch.title ?? "Note", data: patch.data });
  if (opts?.refresh) refresh();
  return { id: row.id };
}

/** Find items of any kind by their title or anything written on them. */
export async function searchItems(q: string) {
  const store = await guard();
  const needle = q.trim().slice(0, 80);
  if (needle.length < 2) return [];
  const like = `%${needle.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await store
    .select({ id: items.id, kind: items.kind, title: items.title, status: items.status })
    .from(items)
    .where(or(ilike(items.title, like), sql`${items.data}::text ilike ${like}`))
    .orderBy(sql`(${items.title} ilike ${like}) desc`, desc(items.updatedAt))
    .limit(12);
  return rows.filter((r) => isKind(r.kind));
}

/** An outreach message went out: log it, move "to contact" on, and set the next follow-up. */
export async function touched(id: number, channel: string, days = 3) {
  const store = await guard();
  const [it] = await store.select().from(items).where(eq(items.id, id)).limit(1);
  if (!it) return;
  const next = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  const touches = Number((it.data as { touches?: number }).touches ?? 0) + 1;
  await updateItem(store, id, { status: it.status === "to-contact" ? "contacted" : it.status, due: next, data: { touches } });
  await logEvent(store, id, `Messaged on ${channel}, follow up ${next}`);
  refresh();
}

export async function addNote(id: number, text: string) {
  const store = await guard();
  if (text.trim()) await logEvent(store, id, text.trim());
  refresh();
}

/** Paste or upload a CSV of businesses: name, sector, area, phone, email, person, notes (header row optional). */
export async function importOutreach(csv: string) {
  const store = await guard();
  const rows = parseCsv(csv).filter((r) => r.some((c) => c.trim()));
  if (!rows.length) return { added: 0 };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const hasHead = head.includes("name") || head.includes("business");
  const cols = hasHead ? head : ["name", "sector", "area", "phone", "email", "person", "notes"];
  const body = hasHead ? rows.slice(1) : rows;
  let added = 0;
  for (const r of body.slice(0, 500)) {
    const get = (k: string) => r[cols.indexOf(k)]?.trim() ?? "";
    const name = get("name") || get("business");
    if (!name) continue;
    await createItem(store, "outreach", { title: name, data: { sector: get("sector"), area: get("area"), phone: get("phone"), email: get("email"), person: get("person") || get("contact"), notes: get("notes"), pitch: get("pitch"), channel: get("email") && !get("phone") ? "Email" : "WhatsApp" } });
    added++;
  }
  refresh();
  return { added };
}

/**
 * Paste or upload a list into any board. Needs a header row. Columns match a
 * field by its key or label (case and punctuation ignored), so the agency
 * pipeline's own leads.csv pastes in as it is. Also understood: title (or
 * name, company, business), status or stage, due (or target, deadline,
 * YYYY-MM-DD). Checklist cells split on "|". Rows whose title is already on
 * the board are skipped, so pasting the same list twice is harmless.
 */
export async function importItems(kind: string, csv: string) {
  const store = await guard();
  if (!isKind(kind)) throw new Error("Unknown kind");
  const def = KINDS[kind];
  const rows = parseCsv(csv).filter((r) => r.some((c) => c.trim()));
  if (rows.length < 2) return { added: 0, skipped: 0 };
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const head = rows[0].map(norm);
  const col = (...names: string[]) => head.findIndex((h) => h !== "" && names.filter(Boolean).map(norm).includes(h));
  const titleAt = col("title", "name", "company", "business", "book");
  if (titleAt < 0) return { added: 0, skipped: 0, error: "No title column: add a header named title, name or company." };
  const stageAt = col("status", "stage");
  const dueAt = col("due", "target", "deadline");
  const firstAt = col("first_name", "firstname");
  const lastAt = col("last_name", "lastname");
  const fieldAt = def.fields.map((f) => ({ f, at: col(f.key, f.label, f.key === "gap" ? "gap_id" : "", f.key === "evidence" ? "gap_evidence" : "") }));
  const have = new Set((await store.select({ title: items.title }).from(items).where(eq(items.kind, kind))).map((r) => r.title.trim().toLowerCase()));
  let added = 0;
  let skipped = 0;
  for (const r of rows.slice(1, 501)) {
    const cell = (i: number) => (i >= 0 ? (r[i] ?? "").trim() : "");
    const title = cell(titleAt);
    if (!title || have.has(title.toLowerCase())) {
      if (title) skipped++;
      continue;
    }
    const data: Record<string, unknown> = {};
    for (const { f, at } of fieldAt) {
      const v = cell(at);
      if (!v) continue;
      data[f.key] = f.type === "checklist" ? v.split("|").map((t) => ({ text: t.trim(), done: false })).filter((c) => c.text) : v;
    }
    if (!data.person && (cell(firstAt) || cell(lastAt)) && def.fields.some((f) => f.key === "person")) data.person = [cell(firstAt), cell(lastAt)].filter(Boolean).join(" ");
    const raw = cell(stageAt).toLowerCase();
    const stage = def.stages.find((s) => s.id === raw || s.label.toLowerCase() === raw)?.id;
    const due = /^\d{4}-\d{2}-\d{2}$/.test(cell(dueAt)) ? cell(dueAt) : null;
    await createItem(store, kind, { title, status: stage, due, data });
    have.add(title.toLowerCase());
    added++;
  }
  refresh();
  return { added, skipped };
}

/** An agency touch went out: move the card one step along the day 0 / 3 / 7 / 14 cadence and set the next due date. */
export async function agencyTouch(id: number) {
  const store = await guard();
  const [it] = await store.select().from(items).where(eq(items.id, id)).limit(1);
  const step = it && it.kind === "agency" ? AGENCY_NEXT[it.status] : undefined;
  if (!it || !step) return;
  const today = new Date().toISOString().slice(0, 10);
  const due = step.days === null ? null : new Date(Date.now() + step.days * 864e5).toISOString().slice(0, 10);
  const touches = Number((it.data as { touches?: number }).touches ?? 0) + 1;
  await updateItem(store, id, { status: step.to, due, data: { touches } });
  await logEvent(store, id, `${step.log} on ${today}${due ? `, next touch ${due}` : ", nothing more owed"}`);
  refresh();
}

function parseCsv(s: string) {
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === "," || c === "\t") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell);
      out.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  row.push(cell);
  out.push(row);
  return out;
}

/** An optional starting week for the workout plan; every session can be edited or deleted. */
export async function workoutTemplate() {
  const store = await guard();
  const week: [string, string, string][] = [
    ["mon", "Upper body", "Push-ups 4×12\nDumbbell press 4×10\nRows 4×10\nShoulder press 3×10\nPlank 3×45s"],
    ["tue", "Run", "Easy run 30 min\nStretch 10 min"],
    ["thu", "Lower body", "Squats 4×10\nRomanian deadlift 4×10\nLunges 3×12 each\nCalf raises 3×15"],
    ["sat", "Basketball", "Shooting: 100 makes\nPickup games 60 min"],
  ];
  for (const [day, title, exercises] of week) await createItem(store, "workout", { title, status: day, data: { exercises } });
  refresh();
}

/** Leads: mirror the website message's status when a lead moves. */
export async function leadStage(id: number, status: string) {
  const store = await guard();
  const row = await updateItem(store, id, { status });
  const mid = Number((row?.data as { messageId?: number } | undefined)?.messageId);
  if (Number.isInteger(mid) && mid > 0 && status !== "new") await store.update(messages).set({ status: status === "lost" ? "archived" : "replied" }).where(eq(messages.id, mid));
  refresh();
}

/* ------------------------------------------------------------------ site + telegram (unchanged behaviour) */

export async function setStatus(form: FormData) {
  if (!(await signedIn())) redirect("/office/login");
  const id = Number(form.get("id"));
  const status = String(form.get("status"));
  const store = await db();
  if (!store || !Number.isInteger(id) || !["new", "replied", "archived"].includes(status)) return;
  await store.update(messages).set({ status }).where(eq(messages.id, id));
  refresh();
}

export async function testTelegram() {
  if (!(await signedIn())) redirect("/office/login");
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const r = await send(
    frame("test", ["If you can read this, new visits, notable visits, messages and the daily digest will reach this chat.", "", line("Sent from", origin), line("At", new Date().toUTCString())], "🧪 Test from the Office"),
    { buttons: [[{ text: "Open the Office", url: `${origin}/office` }]] },
  );
  redirect(`/office/settings?test=${r.ok ? "sent" : encodeURIComponent(r.error)}`);
}

export type ChatList = { error?: string; chats?: { id: string; name: string; type: string }[] };

/** List the chats that recently messaged the bot (works while the bot has no webhook). */
export async function findChats(): Promise<ChatList> {
  if (!(await signedIn())) redirect("/office/login");
  const r = await recentChats();
  if (!r.ok) return { error: r.error };
  return { chats: r.chats };
}

export async function pickChat(form: FormData) {
  if (!(await signedIn())) redirect("/office/login");
  const id = String(form.get("id") ?? "");
  if (!/^-?\d{3,20}$/.test(id)) redirect("/office/settings?chat=invalid");
  const ok = await saveChat(id);
  redirect(`/office/settings?chat=${ok ? "saved" : "no_database"}`);
}


/* ---------- visitor notes and photos ---------- */

export async function moderateGuest(id: number, status: "approved" | "rejected" | "pending") {
  const store = await guard();
  const { setGuestStatus } = await import("@/lib/guests");
  await setGuestStatus(store, id, status);
  refresh();
  revalidatePath("/api/guest");
}

export async function removeGuest(id: number) {
  const store = await guard();
  const { deleteGuest } = await import("@/lib/guests");
  await deleteGuest(store, id);
  refresh();
}
