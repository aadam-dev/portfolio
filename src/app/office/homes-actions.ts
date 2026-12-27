"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { signedIn } from "@/lib/office/auth";
import { changeHome, changePlan, getPlan, PLAN_ID, saveLink, SLUG } from "@/lib/office/homes";
import { createItem } from "@/lib/office/items";

/* Every action checks sign-in again and validates what it is given. */
async function guard() {
  if (!(await signedIn())) redirect("/office/login");
  const store = await db();
  if (!store) throw new Error("The database is not connected.");
  return store;
}
const refresh = () => revalidatePath("/office", "layout");
type Done = { error: string } | { ok: true };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const nice = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The code comes back once and is not stored in readable form anywhere. */
export async function setHomeCode(slug: string, typed?: string): Promise<{ error: string } | { code: string }> {
  const store = await guard();
  if (!SLUG.test(slug)) return { error: "Unknown house." };
  const r = await changeHome(slug, { do: "code", ...(typed ? { code: String(typed).slice(0, 40) } : {}) });
  if (!r.ok) return { error: r.error };
  await saveLink(store, slug, {}, typed ? "Set a code by hand" : "Made a new code");
  refresh();
  return { code: r.data.code! };
}

export async function setHomeExpiry(slug: string, date: string | null): Promise<Done> {
  const store = await guard();
  if (!SLUG.test(slug) || (date !== null && !DATE.test(date))) return { error: "Pick a date." };
  if (date && date < new Date().toISOString().slice(0, 10)) return { error: "That date has passed. To close the link now, switch it off." };
  const r = await changeHome(slug, { do: "expiry", date });
  if (!r.ok) return { error: r.error };
  await saveLink(store, slug, {}, date ? `Link ends ${nice(date)}` : "Removed the end date");
  refresh();
  return { ok: true };
}

export async function setHomeOpen(slug: string, open: boolean): Promise<Done> {
  const store = await guard();
  if (!SLUG.test(slug)) return { error: "Unknown house." };
  const r = await changeHome(slug, { do: open ? "open" : "close" });
  if (!r.ok) return { error: r.error };
  await saveLink(store, slug, {}, open ? "Switched the link on" : "Switched the link off");
  refresh();
  return { ok: true };
}

/** The app that opens this house without a code. The normal link isn't affected. */
export async function setHomeDoor(slug: string, on: boolean): Promise<Done> {
  const store = await guard();
  if (!SLUG.test(slug)) return { error: "Unknown house." };
  const r = await changeHome(slug, { do: "door", on: on === true });
  if (!r.ok) return { error: r.error };
  await saveLink(store, slug, {}, `Switched ${r.data.door?.name ?? "app"} access ${on ? "on" : "off"}`);
  refresh();
  return { ok: true };
}

export async function saveHomeClient(slug: string, v: { leadId: number | null; fee: string; renews: string }): Promise<Done> {
  const store = await guard();
  if (!SLUG.test(slug)) return { error: "Unknown house." };
  if (v.renews && !DATE.test(v.renews)) return { error: "Pick a renewal date." };
  const fee = String(v.fee ?? "").replace(/[^\d.]/g, "").slice(0, 12);
  let leadId: number | null = null;
  if (v.leadId) {
    const [lead] = await store.select({ id: items.id }).from(items).where(and(eq(items.id, Number(v.leadId)), eq(items.kind, "lead"))).limit(1);
    if (!lead) return { error: "That lead no longer exists." };
    leadId = lead.id;
  }
  await saveLink(store, slug, { leadId, fee, renews: v.renews || null }, "Updated the client details");
  refresh();
  return { ok: true };
}

/** `upTo` is the newest comment on screen, so one that arrives meanwhile stays unread. */
export async function readHomeComments(slug: string, upTo: string): Promise<Done> {
  const store = await guard();
  const at = new Date(upTo);
  if (!SLUG.test(slug) || Number.isNaN(at.getTime())) return { error: "Unknown house." };
  await saveLink(store, slug, { commentsReadAt: at });
  refresh();
  return { ok: true };
}

export async function planSeen(id: string): Promise<Done> {
  await guard();
  if (!PLAN_ID.test(id)) return { error: "Unknown plan." };
  const r = await changePlan(id, "seen");
  if (!r.ok) return { error: r.error };
  refresh();
  return { ok: true };
}

export async function deletePlan(id: string): Promise<Done> {
  await guard();
  if (!PLAN_ID.test(id)) return { error: "Unknown plan." };
  const r = await changePlan(id, "delete");
  if (!r.ok) return { error: r.error };
  refresh();
  return { ok: true };
}

export async function planToLead(id: string): Promise<{ error: string } | { leadId: number }> {
  const store = await guard();
  if (!PLAN_ID.test(id)) return { error: "Unknown plan." };
  const r = await getPlan(id);
  if (!r.ok) return { error: r.error };
  const p = r.data;
  const lead = await createItem(store, "lead", { title: p.name, data: { contact: p.contact, source: "Website", next: "Look through the plan and reply with a price", notes: [`House plan ${p.id}`, p.where && `Where: ${p.where}`, p.note].filter(Boolean).join("\n") } });
  await changePlan(id, "seen");
  refresh();
  return { leadId: lead.id };
}
