import { Download } from "lucide-react";
import Board from "../../ui/Board";
import ImportCsv from "../../ui/ImportCsv";
import Tabs from "../../ui/Tabs";
import { load } from "../../ui/load";
import { KINDS } from "@/lib/office/kinds";
import { Hint, NoDb, Page, PageHead, Stages } from "../../ui/parts";

export const dynamic = "force-dynamic";

const AGENCY_HINT =
  "Paste the agency pipeline's leads.csv as it is, or pick the file. It needs the header row. Company becomes the card; first and last name become the decision-maker; the status column places each card. Agencies already on the board are skipped.";

export default async function Outreach({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "tracker" } = await searchParams;
  const d = await load(["outreach", "agency", "template"]);
  if (!d) return <NoDb />;
  const rows = d.of("outreach");
  const agencies = d.of("agency");
  const day = new Date().toISOString().slice(0, 10);
  const due = rows.filter((r) => r.due && r.due <= day && !["won", "lost", "not-now"].includes(r.status)).length;
  const agencyDue = agencies.filter((r) => r.due && r.due <= day && !["won", "lost", "breakup"].includes(r.status)).length;
  const ready = agencies.filter((r) => r.status === "validated").length;
  return (
    <Page>
      <PageHead title="Outreach">
        {tab === "agencies"
          ? `Agencies I build for: one real gap each, then day 3, 7 and 14 follow-ups. ${ready ? `${ready} ready to send.` : ""} ${agencyDue ? `${agencyDue} touch${agencyDue === 1 ? "" : "es"} due.` : ""}`
          : `Businesses to reach, what I could build them, and when to follow up. ${due ? `${due} follow-up${due === 1 ? "" : "s"} due.` : ""}`}
      </PageHead>
      <Tabs
        base="/office/outreach"
        on={tab}
        tabs={[
          ["tracker", `Local · ${rows.length}`],
          ["agencies", `Agencies · ${agencies.length}`],
          ["templates", `Messages · ${d.of("template").length}`],
        ]}
      />
      {tab === "templates" ? (
        <>
          <Hint>Templates fill in {"{name}"}, {"{business}"} and {"{pitch}"} from each business.</Hint>
          <Board kind="template" rows={d.of("template")} />
        </>
      ) : tab === "agencies" ? (
        <>
          <Stages stages={KINDS.agency.stages} rows={agencies} />
          <Hint>
            No gap, no send. A card can only log its first email once it has a decision-maker and an email. Send cold email from the outreach mailbox, never from the site&apos;s Resend address.
          </Hint>
          <div className="mb-4">
            <ImportCsv kind="agency" noun="agency" hint={AGENCY_HINT} example={"company,website,country,first_name,last_name,role,email,gap_id,first_line,status\nStudio Name,https://studio.com,UK,Jane,Doe,Founder,jane@studio.com,slow-mobile,…,validated"} />
          </div>
          <Board kind="agency" rows={agencies} compact />
        </>
      ) : (
        <>
          <Stages stages={KINDS.outreach.stages} rows={rows} />
          <div className="mb-4 flex flex-wrap items-start gap-2">
            <ImportCsv />
            <a href="/office/outreach/export" className="btn btn-line !h-10 !px-4 !text-[13px]">
              <Download className="w-4 h-4" /> Export CSV
            </a>
          </div>
          <Board kind="outreach" rows={rows} templates={d.of("template")} compact />
        </>
      )}
    </Page>
  );
}
