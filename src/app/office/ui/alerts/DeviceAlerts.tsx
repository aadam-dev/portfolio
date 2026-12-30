"use client";

import { useState, useTransition } from "react";
import { BellOff, BellRing } from "lucide-react";
import { visitAlerts } from "../../alerts-actions";
import { sendTest, turnOff, turnOn, useAlerts, type Alerts } from "./device";

const SAY: Record<Alerts, [string, string]> = {
  checking: ["Checking this device", ""],
  install: ["Add the Office to your Home Screen first", "In Safari, press Share, then Add to Home Screen. Open the Office from its new icon and turn notifications on there. If you already have an older Office icon, remove it and add it again."],
  unsupported: ["This browser can't show notifications", "Use Chrome, Edge, Firefox or Safari, or open the installed Office app."],
  blocked: ["Notifications are blocked here", "Allow them for the Office in this device's settings, then come back."],
  off: ["Notifications are off on this device", "Get visits, messages, plans and comments as they happen, even with the Office closed. The app's icon shows how many you haven't read."],
  on: ["Notifications are on for this device", "The app's icon shows how many you haven't read."],
};

/** Turn notifications on or off for the device in hand, and choose whether every visit counts as one. */
export default function DeviceAlerts({ pushKey, visits, offer }: { pushKey: string | null; visits?: boolean; offer?: boolean }) {
  const state = useAlerts();
  const [every, setEvery] = useState(visits);
  const [said, setSaid] = useState<string | null>(null);
  const [busy, begin] = useTransition();
  // on the alerts page it is only an invitation, gone once accepted
  if (offer && !said && (state === "on" || state === "checking")) return null;
  const [title, about] = SAY[state];
  const Icon = state === "on" ? BellRing : BellOff;
  const btn = "btn !h-11 !px-4 !text-[13px]";
  return (
    <div className={offer ? "card mb-5 p-5" : ""}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="inline-flex items-center gap-2 text-[15px] font-medium">
            <Icon className="h-4 w-4 shrink-0" style={{ color: state === "on" ? "var(--o-good)" : "var(--o-warn)" }} aria-hidden /> {title}
          </p>
          {about && <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-3)]">{about}</p>}
        </div>
        {pushKey && state === "off" && (
          <button type="button" disabled={busy} className={`${btn} btn-solid`} onClick={() => begin(async () => setSaid((await turnOn(pushKey)) ?? "Notifications are on."))}>
            {busy ? "Turning on" : "Turn on"}
          </button>
        )}
        {state === "on" && (
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={`${btn} btn-line`} onClick={() => begin(async () => setSaid((await sendTest()) ? "Test sent. It should show in a moment." : "The test couldn't be sent. Turn notifications off and on again."))}>
              Send a test
            </button>
            <button
              type="button"
              disabled={busy}
              className={`${btn} btn-line`}
              onClick={() =>
                begin(async () => {
                  await turnOff();
                  setSaid(null);
                })
              }
            >
              Turn off
            </button>
          </div>
        )}
      </div>
      {said && (
        <p role="status" className="mt-3 text-[13px] text-[var(--ink-2)]">
          {said}
        </p>
      )}
      {every !== undefined && (
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 border-t border-[var(--line)] pt-4 text-[13.5px]">
          <input
            type="checkbox"
            checked={every}
            onChange={(e) => {
              const on = e.target.checked;
              setEvery(on);
              visitAlerts(on).catch(() => {
                setEvery(!on);
                setSaid("That didn't save. Try again.");
              });
            }}
            className="h-5 w-5 shrink-0 accent-[var(--accent)]"
          />
          <span>
            Every new visit
            <span className="block text-[12px] text-[var(--ink-3)]">Off: only visits that come back, stay or try something. This applies to all your devices.</span>
          </span>
        </label>
      )}
    </div>
  );
}
