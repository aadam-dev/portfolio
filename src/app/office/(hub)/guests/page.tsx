import { Inbox, MessageSquareHeart } from "lucide-react";
import { db } from "@/db";
import { officeGuests } from "@/lib/guests";
import GuestRow from "../../ui/GuestRow";
import { Count, Empty, NoDb, Page, PageHead, Panel } from "../../ui/parts";

export const dynamic = "force-dynamic";

function Rows({ rows }: { rows: Awaited<ReturnType<typeof officeGuests>> }) {
  return (
    <ul className="grid items-start gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((r) => (
        <GuestRow key={r.id} row={{ ...r, at: r.at.toISOString() }} />
      ))}
    </ul>
  );
}

/** Notes and selfies left in Aadam OS and on the phone. Nothing is public until approved here. */
export default async function Guests() {
  const store = await db();
  if (!store) return <NoDb />;
  const rows = await officeGuests(store);
  const pending = rows.filter((r) => r.status === "pending");
  const rest = rows.filter((r) => r.status !== "pending");
  return (
    <Page>
      <PageHead title="Guests">Notes from the sticky in Aadam OS and selfies from the phone&apos;s camera. They go public only when you approve them.</PageHead>
      <div className="space-y-5">
        <Panel title="Waiting for you" flush action={<Count n={pending.length} />}>
          {pending.length ? <Rows rows={pending} /> : <Empty icon={Inbox}>Nothing waiting. New notes and photos queue here until you say yes or no.</Empty>}
        </Panel>
        <Panel title="Decided" flush action={<Count n={rest.length} />}>
          {rest.length ? <Rows rows={rest} /> : <Empty icon={MessageSquareHeart}>Notes and photos you approve or reject are kept here.</Empty>}
        </Panel>
      </div>
    </Page>
  );
}
