import Board from "../../ui/Board";
import { load } from "../../ui/load";
import { NoDb, Page, PageHead } from "../../ui/parts";
import { KINDS } from "@/lib/office/kinds";

export const dynamic = "force-dynamic";

const money = (n: number) => `GHS ${Math.round(n).toLocaleString("en-US")}`;
const num = (v: unknown) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;

export default async function Leads() {
  const d = await load(["lead"]);
  if (!d) return <NoDb />;
  const rows = d.of("lead");
  const TONE: Record<string, string> = { good: "var(--o-good)", warn: "var(--o-warn)", accent: "var(--o-blue)", muted: "var(--ink-4)" };
  return (
    <Page>
      <PageHead title="Leads">Every website message and brief lands here. Add the ones from WhatsApp, calls and referrals too.</PageHead>
      <dl className="o-scroll-none -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:rounded-[22px] md:bg-[var(--o-panel)] md:p-2">
        {KINDS.lead.stages.map((s) => {
          const inStage = rows.filter((r) => r.status === s.id);
          const value = inStage.reduce((a, r) => a + num(r.data.value), 0);
          return (
            <div key={s.id} className={`min-w-[128px] flex-1 rounded-2xl bg-[var(--surface)] px-4 py-3.5 shadow-[var(--o-shadow-1)]`}>
              <dt className="flex items-center gap-1.5 whitespace-nowrap text-[12px] text-[var(--ink-3)]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[s.tone ?? ""] ?? "var(--ink-3)" }} />
                {s.label}
              </dt>
              <dd className="mt-1 flex items-baseline gap-2">
                <span className="text-[26px] font-normal leading-none tracking-[-0.03em] tabular-nums">{inStage.length}</span>
                {value > 0 && <span className="whitespace-nowrap text-[11.5px] tabular-nums text-[var(--ink-3)]">{money(value)}</span>}
              </dd>
            </div>
          );
        })}
      </dl>
      <Board kind="lead" rows={rows} />
    </Page>
  );
}
