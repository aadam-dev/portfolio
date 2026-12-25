"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deletePlan, planSeen, planToLead } from "../../homes-actions";
import Sheet from "../Sheet";
import { toast } from "../Toast";

const NET = { error: "That didn't go through. Check your connection and try again." };

export function PlanActions({ id, fresh }: { id: string; fresh: boolean }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [busy, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className="btn btn-solid"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await planToLead(id).catch(() => NET);
            if ("error" in r) return toast(r.error);
            toast("Added to Leads", { label: "Open", run: () => router.push(`/office/leads?open=${r.leadId}`) });
          })
        }
      >
        Make it a lead
      </button>
      {fresh && (
        <button
          type="button"
          className="btn btn-line"
          disabled={busy}
          onClick={() =>
            start(async () => {
              const r = await planSeen(id).catch(() => NET);
              if ("error" in r) toast(r.error);
            })
          }
        >
          Mark as seen
        </button>
      )}
      <button type="button" className="btn btn-line !w-11 !px-0" aria-label="Delete this plan" onClick={() => setAsk(true)}>
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
      <Sheet open={ask} onClose={() => setAsk(false)} label="Delete this plan" side="bottom">
        <div className="p-6">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Delete this plan?</h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--ink-2)]">The pictures and their contact details are deleted for good. This can&apos;t be undone.</p>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              className="btn o-danger"
              disabled={busy}
              onClick={() =>
                start(async () => {
                  const r = await deletePlan(id).catch(() => NET);
                  if ("error" in r) return toast(r.error);
                  router.push("/office/homes");
                  toast("Plan deleted");
                })
              }
            >
              {busy ? "Deleting…" : "Delete"}
            </button>
            <button type="button" className="btn btn-line" onClick={() => setAsk(false)}>
              Keep it
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
