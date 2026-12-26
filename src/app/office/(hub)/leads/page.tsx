import Board from "../../ui/Board";
import { load } from "../../ui/load";
import { NoDb, Page, PageHead, Stages } from "../../ui/parts";
import { KINDS } from "@/lib/office/kinds";

export const dynamic = "force-dynamic";

const money = (n: number) => `GHS ${Math.round(n).toLocaleString("en-US")}`;
const num = (v: unknown) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;

export default async function Leads() {
  const d = await load(["lead"]);
  if (!d) return <NoDb />;
  const rows = d.of("lead");
  return (
    <Page>
      <PageHead title="Leads">Every website message and brief lands here. Add the ones from WhatsApp, calls and referrals too.</PageHead>
      <Stages
        stages={KINDS.lead.stages}
        rows={rows}
        sum={(r) => {
          const value = r.reduce((a, x) => a + num(x.data.value), 0);
          return value > 0 ? money(value) : null;
        }}
      />
      <Board kind="lead" rows={rows} />
    </Page>
  );
}
