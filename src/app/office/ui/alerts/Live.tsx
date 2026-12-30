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
    let heard = 0;
    const show = (n: number, arriving = false) => {
      setUnread(n, arriving);
      if (n && onList) router.refresh();
    };
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      const before = heard;
      const r = await fetch("/office/alerts/count").catch(() => null);
      if (!r?.ok) return;
      const { n } = await r.json();
      // news that came in meanwhile knows better
      if (heard === before) show(n);
    };
    const told = (e: MessageEvent) => {
      if (e.data?.type !== "office-unread") return;
      heard += 1;
      // the payload count is from send time, and a late push can be older than the badge
      void fetch("/office/alerts/count")
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => show(typeof body?.n === "number" ? body.n : Number(e.data.unread) || 0, true))
        .catch(() => show(Number(e.data.unread) || 0, true));
    };
    const every = window.setInterval(ask, 60_000);
    document.addEventListener("visibilitychange", ask);
    navigator.serviceWorker?.addEventListener("message", told);
    return () => {
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", ask);
      navigator.serviceWorker?.removeEventListener("message", told);
    };
  }, [onList, router]);
  return null;
}

/** On the list: what is on screen counts as read. */
export function Seen({ ids }: { ids: number[] }) {
  useEffect(() => {
    const read = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", read);
      readAlerts(ids).then((n) => setUnread(n), () => undefined);
    };
    document.addEventListener("visibilitychange", read);
    read();
    return () => document.removeEventListener("visibilitychange", read);
  }, [ids]);
  return null;
}

export function SignedOut() {
  useEffect(() => void forget(), []);
  return null;
}
