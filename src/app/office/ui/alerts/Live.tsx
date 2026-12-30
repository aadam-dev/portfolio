"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { readAlerts } from "../../alerts-actions";
import { forget, setUnread, start } from "./device";

/** Keeps the unread number right while the Office is open: at once with notifications on, within a minute without. */
export function LiveAlerts({ unread, pushKey, session }: { unread: number; pushKey: string | null; session: string }) {
  const router = useRouter();
  const onList = usePathname() === "/office/alerts";
  useEffect(() => setUnread(unread), [unread]);
  // again after a new sign-in code, which cuts off every device until it is saved anew
  useEffect(() => void start(pushKey), [pushKey, session]);
  useEffect(() => {
    let asked = 0;
    let shown = 0;
    const ask = async (arriving = false) => {
      const request = ++asked;
      const r = await fetch("/office/alerts/count").catch(() => null);
      if (!r?.ok) return;
      const { n } = await r.json();
      if (request <= shown) return;
      shown = request;
      // An older response must not dismiss a notification while its count is pending.
      setUnread(n, arriving || request < asked);
      if (n && onList) router.refresh();
    };
    const poll = () => {
      if (document.visibilityState === "visible") void ask();
    };
    const told = (e: MessageEvent) => {
      // Push snapshots can arrive out of order; read the current count instead.
      if (e.data?.type === "office-unread") void ask(true);
    };
    const every = window.setInterval(poll, 60_000);
    document.addEventListener("visibilitychange", poll);
    navigator.serviceWorker?.addEventListener("message", told);
    return () => {
      shown = asked;
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", poll);
      navigator.serviceWorker?.removeEventListener("message", told);
    };
  }, [onList, router]);
  return null;
}

/** On the list: what is on screen counts as read. */
export function Seen({ upTo }: { upTo: number }) {
  useEffect(() => {
    const read = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", read);
      readAlerts(upTo).then((n) => setUnread(n), () => undefined);
    };
    document.addEventListener("visibilitychange", read);
    read();
    return () => document.removeEventListener("visibilitychange", read);
  }, [upTo]);
  return null;
}

export function SignedOut() {
  useEffect(() => void forget(), []);
  return null;
}
