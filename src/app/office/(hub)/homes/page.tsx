import Link from "next/link";
import { ChevronRight, House, MessageSquareText } from "lucide-react";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { daysTo, links, listHomes, listPlans, unread } from "@/lib/office/homes";
import { NoDb, Page, PageHead, Panel } from "../../ui/parts";
import { day, moment, StatusChip, Trouble } from "../../ui/homes/bits";

export const dynamic = "force-dynamic";

export default async function Homes() {
  const store = await db();
  if (!store) return <NoDb />;
  const [h, p, l] = await Promise.all([listHomes(), listPlans(), links(store)]);
  const ids = [...l.values()].flatMap((x) => (x.leadId ? [x.leadId] : []));
  const leads = new Map(ids.length ? (await store.select({ id: items.id, title: items.title }).from(items).where(inArray(items.id, ids))).map((x) => [x.id, x.title]) : []);
  const row = "group flex min-h-[72px] items-center gap-4 px-4 py-3 transition-colors hover:bg-[var(--tint)] md:px-5";
  return (
    <Page>
      <PageHead title="Homes">The 3D houses you share with clients, and the plans people send you.</PageHead>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel title="Houses" flush>
          {!h.ok ? (
            <Trouble>{h.error}</Trouble>
          ) : h.data.homes.length ? (
            <ul className="card divide-y divide-[var(--line)] overflow-hidden">
              {h.data.homes.map((x) => {
                const link = l.get(x.slug);
                const news = unread(x.comments, link);
                const who = link?.leadId ? leads.get(link.leadId) : null;
                return (
                  <li key={x.slug}>
                    <Link href={`/office/homes/${x.slug}`} className={row}>
                      <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--tint)] text-[var(--ink-3)] sm:grid">
                        <House className="h-[18px] w-[18px]" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-medium">{x.name}</span>
                        <span className="mt-0.5 block truncate text-[13px] text-[var(--ink-3)]">
                          {who ? `${who} · ` : ""}
                          {x.lastOpened ? `opened ${moment(x.lastOpened)}` : "not opened yet"}
                        </span>
                      </span>
                      {news > 0 && (
                        <span className="o-chip" data-tone="accent">
                          <MessageSquareText className="h-3.5 w-3.5" aria-hidden />
                          {news} new
                        </span>
                      )}
                      <StatusChip status={x.status} endsIn={x.expiresAt ? daysTo(x.expiresAt) : null} />
                      <ChevronRight className="hidden h-4 w-4 shrink-0 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5 sm:block" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="card px-5 py-8 text-[14px] text-[var(--ink-3)]">No houses yet. One appears here by itself as soon as its tour is published.</p>
          )}
        </Panel>
        <Panel title="Plans people sent" flush>
          {!p.ok ? (
            h.ok && <Trouble>{p.error}</Trouble>
          ) : p.data.plans.length ? (
            <ul className="card divide-y divide-[var(--line)] overflow-hidden">
              {p.data.plans.map((x) => (
                <li key={x.id}>
                  <Link href={`/office/homes/plans/${x.id}`} className={row}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{x.name}</span>
                      <span className="mt-0.5 block truncate text-[13px] text-[var(--ink-3)]">
                        {day(x.at)} · {x.files.length} file{x.files.length === 1 ? "" : "s"}
                        {x.where ? ` · ${x.where}` : ""}
                      </span>
                    </span>
                    {x.unfinished && (
                      <span className="o-chip" data-tone="soon">
                        Didn&apos;t finish
                      </span>
                    )}
                    {x.status === "new" && (
                      <span className="o-chip" data-tone="accent">
                        New
                      </span>
                    )}
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-[var(--ink-3)] sm:block" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card px-5 py-8 text-[14px] text-[var(--ink-3)]">Nothing sent yet. Plans from the form on homes.aadambuilds.dev land here.</p>
          )}
        </Panel>
      </div>
    </Page>
  );
}
