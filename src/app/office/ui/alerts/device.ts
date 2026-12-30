"use client";

import { useSyncExternalStore } from "react";
import { dropDevice, saveDevice, testDevice } from "../../alerts-actions";

/** Notifications on this device, and the number of unread ones here and on the app's icon. */

export type Alerts = "checking" | "install" | "unsupported" | "blocked" | "off" | "on";
let alerts: Alerts = "checking";
let count: number | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
const setAlerts = (a: Alerts) => {
  alerts = a;
  emit();
};
export const useAlerts = () => useSyncExternalStore(subscribe, () => alerts, () => "checking" as Alerts);
export const useUnread = (start: number) => useSyncExternalStore(subscribe, () => count ?? start, () => start);

export function setUnread(n: number, arriving = false) {
  count = n;
  emit();
  const nav = navigator as { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  void (n ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => undefined);
  // all read: take down what is still showing on this device, but never the one just arriving
  if (!n && !arriving) void worker().then((w) => w?.getNotifications?.()).then((l) => l?.forEach((x) => x.close()), () => undefined);
}

const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const worker = async () => ("serviceWorker" in navigator ? navigator.serviceWorker.getRegistration("/office") : undefined);
const current = async () => (await (await worker())?.pushManager?.getSubscription()) ?? null;

const FLAG = "office:alerts";
const wanted = () => {
  try {
    return localStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
};
const remember = (on: boolean) => {
  try {
    if (on) localStorage.setItem(FLAG, "1");
    else localStorage.removeItem(FLAG);
  } catch {
    // storage blocked: alerts still work until the next sign-out
  }
};

async function read() {
  // An iPad calls itself a Mac, but a Mac has no touch screen
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (ios && !installed) return setAlerts("install");
  if (!supported()) return setAlerts("unsupported");
  if (Notification.permission === "denied") return setAlerts("blocked");
  setAlerts(Notification.permission === "granted" && wanted() && (await current()) ? "on" : "off");
}

async function register(key: string) {
  const w = await navigator.serviceWorker.ready;
  const make = () => w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  // one made with an older key can't be used again
  const sub = await make().catch(async () => {
    await (await w.pushManager.getSubscription())?.unsubscribe();
    return make();
  });
  const { endpoint, keys } = sub.toJSON();
  return saveDevice({ endpoint, p256dh: keys?.p256dh, auth: keys?.auth });
}

/** On every open: the worker is up to date, and alerts switched on here stay on. */
export async function start(key: string | null) {
  await forgetting; // a quick sign-in must not lose its alerts to the sign-out before it
  try {
    if ("serviceWorker" in navigator) await navigator.serviceWorker.register("/office-sw.js", { scope: "/office", updateViaCache: "none" });
    if (key && supported() && Notification.permission === "granted" && wanted()) await register(key);
  } catch (e) {
    console.error("[alerts]", e);
  }
  await read();
}

export async function turnOn(key: string): Promise<string | null> {
  // asked first, straight from the press: iPhones refuse it any later
  const said = await Notification.requestPermission();
  await forgetting; // sign-out cleanup must finish before a new subscription is saved
  let problem: string | null = null;
  if (said !== "granted") problem = "This device didn't allow notifications. You can change that in its settings for the Office.";
  else
    try {
      if (await register(key)) remember(true);
      else problem = "This device couldn't be saved. Try again.";
    } catch {
      problem = "Notifications couldn't be switched on here. Try again, or use another browser.";
    }
  await read();
  return problem;
}

export async function turnOff() {
  remember(false);
  const sub = await current();
  if (sub) {
    await sub.unsubscribe();
    await dropDevice(sub.endpoint);
  }
  await read();
}

export async function sendTest() {
  const sub = await current();
  return !!sub && testDevice(sub.endpoint);
}

/** Signed out: nothing private may keep arriving here. Signing in again brings it back. */
let forgetting: Promise<void> | undefined;
export const forget = () => (forgetting = clear().catch(() => undefined));
async function clear() {
  await (navigator as { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => undefined);
  const w = await worker();
  (await w?.getNotifications?.())?.forEach((n) => n.close());
  await (await current())?.unsubscribe();
}
