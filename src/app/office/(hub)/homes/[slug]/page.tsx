import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { daysTo, getHome, linkOf, SLUG, unread } from "@/lib/office/homes";
import { moment, StatusChip, Trouble } from "../../../ui/homes/bits";
import { ClientCard, CommentsCard, LinkCard } from "../../../ui/homes/HomeCards";
import { NoDb, Page, PageHead, Panel } from "../../../ui/parts";

export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const store = await db();
  if (!store) return <NoDb />;
  const [r, link, leads] = await Promise.all([
    getHome(slug),
    linkOf(store, slug),
    store.select({ id: items.id, title: items.title, data: items.data }).from(items).where(eq(items.kind, "lead")).orderBy(desc(items.updatedAt)).limit(300),
  ]);
  if (!r.ok && r.status === 404) notFound();
  const back = (
    <Link href="/office/homes" className="mb-3 inline-flex min-h-11 items-center gap-2 text-[13.5px] text-[var(--ink-3)] hover:text-[var(--foreground)] md:min-h-8">
      <ArrowLeft className="h-4 w-4" aria-hidden /> Homes
    </Link>
  );
  if (!r.ok)
    return (
      <Page>
        {back}
        <Trouble>{r.error}</Trouble>
      </Page>
    );
  const h = r.data;
  const lead = leads.find((x) => x.id === link?.leadId);
  const phone = String((lead?.data as Record<string, unknown> | undefined)?.contact ?? "").replace(/[^\d+]/g, "");
  return (
    <Page>
      {back}
      <PageHead
        title={h.name}
        actions={
          <a href={h.link} target="_blank" rel="noopener" className="btn btn-line">
            Open the tour <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        }
      >
        <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-2">
          <StatusChip status={h.status} endsIn={h.expiresAt ? daysTo(h.expiresAt) : null} />
          {h.lastOpened ? `Last opened ${moment(h.lastOpened)}` : "Not opened yet"}
        </span>
      </PageHead>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <LinkCard slug={slug} name={h.name} link={h.link} status={h.status} ends={h.expiresAt?.slice(0, 10) ?? null} codeAt={h.codeAt} door={h.door ?? null} phone={/^\+?\d{9,15}$/.test(phone) ? phone.replace("+", "") : null} />
          <CommentsCard slug={slug} comments={h.comments.map((c) => ({ ...c, when: moment(c.at) }))} fresh={unread(h.comments.map((c) => c.at), link)} />
        </div>
        <div className="grid gap-5">
          <ClientCard key={`${link?.leadId}-${link?.fee}-${link?.renews}`} slug={slug} leads={leads.map((x) => ({ id: x.id, title: x.title }))} leadId={link?.leadId ?? null} fee={link?.fee ?? ""} renews={link?.renews ?? ""} />
          <Panel title="Openings">
            <p className="text-[26px] font-semibold leading-none tabular-nums tracking-[-0.02em]">{h.opened}</p>
            {h.openings.length ? (
              <ul className="mt-4 max-h-56 space-y-2 overflow-y-auto text-[13.5px] tabular-nums text-[var(--ink-2)]" tabIndex={0} aria-label="Times the house was opened">
                {h.openings.map((o) => (
                  <li key={o}>{moment(o)}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13.5px] text-[var(--ink-3)]">You get a Telegram message the first time someone enters the current code.</p>
            )}
          </Panel>
          {link && link.log.length > 0 && (
            <Panel title="What you changed">
              <ul className="space-y-2.5 text-[13.5px]">
                {link.log.slice(0, 12).map((x, i) => (
                  <li key={i} className="flex justify-between gap-4">
                    <span className="text-[var(--ink-2)]">{x.text}</span>
                    <span className="shrink-0 tabular-nums text-[var(--ink-3)]">{moment(x.at)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </Page>
  );
}
