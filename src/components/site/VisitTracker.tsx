"use client";

import { isIgnored, onIgnoreChange } from "@/lib/ignore";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Sends page views to Scout, my separate visit bot (NEXT_PUBLIC_SCOUT_URL), alongside the
 * site's own tracker. Production only. It skips the Office, honours Do Not Track and Global
 * Privacy Control, and sends the path without its query string (UTM tags are sent on their own).
 * Your own browsers are left out: see src/lib/ignore.ts.
 */
export default function VisitTracker() {
  const pathname = usePathname();
  const sent = useRef<string | null>(null);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SCOUT_URL;
    if (!url || process.env.NODE_ENV !== "production") return;
    if (pathname.startsWith("/office")) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;

    const send = () => {
      if (sent.current === pathname) return;
      try {
        if (isIgnored()) return;
      } catch {
        // storage blocked: carry on
      }
      sent.current = pathname;

      let sessionId: string | null = null;
      try {
        sessionId = sessionStorage.getItem("scout-sid");
        if (!sessionId) {
          sessionId = crypto.randomUUID();
          sessionStorage.setItem("scout-sid", sessionId);
        }
      } catch {
        sessionId = crypto.randomUUID();
      }
      const params = new URLSearchParams(location.search);
      const utm = ["utm_source", "utm_medium", "utm_campaign"]
        .map((k) => params.get(k) && `${k.slice(4)}=${params.get(k)}`)
        .filter(Boolean)
        .join(" ");

      fetch(`${url}/api/track`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          sessionId,
          path: pathname,
          referrer: document.referrer,
          language: navigator.language,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          screen: `${screen.width}x${screen.height}`,
          utm,
        }),
      }).catch(() => {});
    };

    send();
    return onIgnoreChange(send);
  }, [pathname]);

  return null;
}
