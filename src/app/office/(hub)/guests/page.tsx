import { db } from "@/db";
import { officeGuests } from "@/lib/guests";
import GuestRow from "../../ui/GuestRow";
import { NoDb, Page, PageHead } from "../../ui/parts";

export const dynamic = "force-dynamic";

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
      <h2 className="mb-3 flex items-center gap-2 text-[13px] font-medium text-[var(--ink-2)]">
        Waiting for you <span className="rounded-md bg-[var(--tint)] px-1.5 py-0.5 text-[11.5px] tabular-nums text-[var(--ink-3)]">{pending.length}</span>
      </h2>
      {pending.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pending.map((r) => (
            <GuestRow key={r.id} row={{ ...r, at: r.at.toISOString() }} />
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-[var(--line-strong)] px-5 py-6 text-[13px] text-[var(--ink-3)]">Nothing waiting. New notes and photos queue here until you say yes or no.</p>
      )}
      <h2 className="mb-3 mt-9 flex items-center gap-2 text-[13px] font-medium text-[var(--ink-2)]">
        Decided <span className="rounded-md bg-[var(--tint)] px-1.5 py-0.5 text-[11.5px] tabular-nums text-[var(--ink-3)]">{rest.length}</span>
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((r) => (
          <GuestRow key={r.id} row={{ ...r, at: r.at.toISOString() }} />
        ))}
      </ul>
    </Page>
  );
}
