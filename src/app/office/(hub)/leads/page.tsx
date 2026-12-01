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
      <dl className="o-scroll-none -mx-4 mb-5 flex gap-px overflow-x-auto px-4 md:mx-0 md:px-0">
        {KINDS.lead.stages.map((s, i, all) => {
          const inStage = rows.filter((r) => r.status === s.id);
          const value = inStage.reduce((a, r) => a + num(r.data.value), 0);
          return (
            <div key={s.id} className={`min-w-[124px] flex-1 border-y border-l border-[var(--line)] bg-[var(--surface)] px-4 py-3 ${i === 0 ? "rounded-l-2xl" : ""} ${i === all.length - 1 ? "rounded-r-2xl border-r" : ""}`}>
              <dt className="flex items-center gap-1.5 whitespace-nowrap text-[12px] text-[var(--ink-3)]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: TONE[s.tone ?? ""] ?? "var(--ink-3)" }} />
                {s.label}
              </dt>
              <dd className="mt-1 flex items-baseline gap-2">
                <span className="text-[20px] font-semibold leading-none tabular-nums">{inStage.length}</span>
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
