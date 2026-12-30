"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pushDevices } from "@/db/schema";
import { epoch, signedIn } from "@/lib/office/auth";
import { push, readIds, setVisitsOn } from "@/lib/office/notify";

async function guard() {
  if (!(await signedIn())) redirect("/office/login");
  const store = await db();
  if (!store) throw new Error("The database is not connected.");
  return store;
}

const text = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);

/** This device wants notifications. Sent again each time the Office opens, so a renewed address is never lost. */
export async function saveDevice(sub: { endpoint?: string; p256dh?: string; auth?: string }) {
  const store = await guard();
  const endpoint = text(sub?.endpoint, 1000);
  const p256dh = text(sub?.p256dh, 200);
  const auth = text(sub?.auth, 100);
  if (!endpoint?.startsWith("https://") || !p256dh || !auth) return false;
  const row = { p256dh, auth, epoch: await epoch() };
  await store.insert(pushDevices).values({ endpoint, ...row }).onConflictDoUpdate({ target: pushDevices.endpoint, set: row });
  return true;
}

export async function dropDevice(endpoint: string) {
  const store = await guard();
  await store.delete(pushDevices).where(eq(pushDevices.endpoint, String(endpoint)));
}

export async function testDevice(endpoint: string) {
  const store = await guard();
  const to = await store.select().from(pushDevices).where(eq(pushDevices.endpoint, String(endpoint)));
  return (await push(store, to, { title: "Notifications are working", body: "This is how news from your sites will arrive.", tag: "test" })) > 0;
}

/** Read the notices that were on the page. Answers with how many are still unread. */
export async function readAlerts(ids: number[]) {
  const store = await guard();
  return readIds(store, Array.isArray(ids) ? ids : []);
}

export async function visitAlerts(on: boolean) {
  await setVisitsOn(await guard(), on === true);
}
