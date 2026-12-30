import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, Inbox as InboxIcon, Monitor, RotateCcw, Smartphone, Tablet } from "lucide-react";
import { db } from "@/db";
import { signedIn } from "@/lib/office/auth";
import { bySite, dashboard, RANGES, rangeOf, type Dashboard } from "@/lib/office/dash";
import { scopeOf, SITES, type Scope } from "@/lib/office/sites";
import { eventLabel, flagEmoji, place } from "@/lib/office/visits";
import { setStatus } from "../../actions";
import OfficeMap from "../../OfficeMap";
import VisitsChart from "../../ui/VisitsChart";
import { BarList, Delta, Empty, Note, Page, PageHead, Panel, Spark } from "../../ui/parts";

export const dynamic = "force-dynamic";

const region = new Intl.DisplayNames(["en"], { type: "region" });
const country = (cc: string | null) => (cc && cc.length === 2 ? `${flagEmoji(cc)}  ${region.of(cc) ?? cc}` : "Unknown");
const host = (r: string | null) => (r ? r.replace(/^https?:\/\/(www\.)?/, "").split("/")[0] : "Direct");
const ago = (d: Date) => {
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
const dur = (s: number) => {
  const v = Math.round(s);
  if (v < 60) return `${v}s`;
  if (v < 3600) return `${Math.floor(v / 60)}m ${String(v % 60).padStart(2, "0")}s`;
  return `${Math.floor(v / 3600)}h ${Math.round((v % 3600) / 60)}m`;
};
const fmtN = (n: number) => n.toLocaleString("en-US");

function DeviceIcon({ d }: { d: string | null }) {
  const I = d === "mobile" ? Smartphone : d === "tablet" ? Tablet : Monitor;
  return <I className="w-3.5 h-3.5" aria-label={d ?? "desktop"} />;
}

const siteHref = (scope: Scope, range: string) => `/office/site?range=${range}${scope === "main" ? "" : `&site=${scope}`}`;

/** Every site side by side. Picking one scopes everything below it. */
function Sites({ rows, on, range, short }: { rows: Awaited<ReturnType<typeof bySite>>; on: Scope; range: string; short: string }) {
  return (
    <nav aria-label="Sites" className="o-scroll-none -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:rounded-[22px] md:bg-[var(--o-panel)] md:p-2">
      {rows.map(({ scope: id, visits, visitors, before }) => (
        <Link
          key={id}
          href={siteHref(id, range)}
          aria-current={id === on ? "page" : undefined}
          className={`min-w-[158px] flex-1 rounded-2xl bg-[var(--surface)] px-4 py-3.5 shadow-[var(--o-shadow-1)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${id === on ? "ring-2 ring-inset ring-[var(--foreground)]" : "hover:bg-[var(--surface-2)]"}`}
        >
          <span className="block truncate text-[12.5px] text-[var(--ink-2)]">{scopeOf(id).label}</span>
          <span className="mt-1 flex items-baseline gap-2">
            <span className="text-[26px] font-normal leading-none tracking-[-0.03em] tabular-nums">{fmtN(visits)}</span>
            <span className="whitespace-nowrap text-[11.5px] tabular-nums text-[var(--ink-3)]">
              {fmtN(visitors)} {visitors === 1 ? "visitor" : "visitors"}
            </span>
          </span>
          <Delta now={visits} before={before} period={short} short={short} />
        </Link>
      ))}
    </nav>
  );
}

function Overview({ d, scope }: { d: Dashboard; scope: Scope }) {
  const period = d.range.label;
  const share = (t: { visits: number; returning: number }) => (t.visits ? (t.returning / t.visits) * 100 : 0);
  const tiles: { label: string; value: string; now: number; before: number; spark: number[]; fmt?: (x: number) => string }[] = [
    { label: "Unique visitors", value: fmtN(d.cur.visitors), now: d.cur.visitors, before: d.prev.visitors, spark: d.points.map((p) => p.visitors) },
    { label: "Average stay", value: dur(d.cur.seconds), now: d.cur.seconds, before: d.prev.seconds, spark: d.points.map((p) => p.seconds) },
    { label: "Returning", value: `${Math.round(share(d.cur))}%`, now: share(d.cur), before: share(d.prev), spark: [], fmt: (x) => `${x > 0 ? "+" : ""}${Math.round(x)} pts` },
    // messages are only written on aadambuilds.dev; elsewhere the useful number is who did more than look
    scope === "main" || scope === "all"
      ? { label: "Messages", value: fmtN(d.cur.messages), now: d.cur.messages, before: d.prev.messages, spark: d.points.map((p) => p.messages) }
      : { label: "Tried something", value: fmtN(d.cur.acted), now: d.cur.acted, before: d.prev.acted, spark: [] },
  ];
  return (
    <div className="grid grid-cols-2 gap-1.5 rounded-[22px] bg-[var(--o-panel)] p-2 lg:grid-cols-12">
      <div className="card col-span-2 lg:col-span-4 p-5 md:p-6 justify-between">
        <p className="text-[13px] text-[var(--ink-2)]">Visits, last {period}</p>
        <div>
          <p className="mt-4 text-[56px] font-normal leading-none tracking-[-0.045em] tabular-nums md:text-[68px]">{fmtN(d.cur.visits)}</p>
          <Delta now={d.cur.visits} before={d.prev.visits} period={period} />
        </div>
      </div>
      {tiles.map((t) => (
        <div key={t.label} className="card col-span-1 lg:col-span-2 p-4 md:p-5">
          <p className="text-[12.5px] text-[var(--ink-3)]">{t.label}</p>
          <p className="mt-2 text-[28px] font-normal leading-tight tracking-[-0.03em] tabular-nums">{t.value}</p>
          <Delta now={t.now} before={t.before} period={period} fmt={t.fmt} short={d.range.id} />
          <div className="mt-auto pt-3">{t.spark.length > 1 && <Spark values={t.spark} />}</div>
        </div>
      ))}
    </div>
  );
}

type Step = { type: string; path: string | null; name: string | null; detail: string | null };

function Steps({ items }: { items: Step[] }) {
  return (
    <p className="mt-1.5 flex flex-wrap gap-1">
      {items.map((e, i) =>
        e.type === "view" ? (
          <span key={i} className="rounded-md bg-[var(--o-track)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-2)]">
            {e.path}
          </span>
        ) : (
          <span key={i} className="rounded-md bg-[var(--o-info)] px-1.5 py-0.5 text-[11px] text-[var(--o-blue)]">
            {eventLabel(e.name)}
            {e.detail && <span className="opacity-75">: {e.detail}</span>}
          </span>
        ),
      )}
    </p>
  );
}

/** What one visit did, in order. The first few show; the rest open in place. */
function Journey({ items }: { items: Step[] }) {
  const rest = items.slice(7);
  return (
    <>
      <Steps items={items.slice(0, 7)} />
      {rest.length > 0 && (
        <details className="group">
          <summary className="mt-1 w-fit cursor-pointer list-none px-1 py-0.5 text-[11.5px] text-[var(--ink-3)] hover:text-[var(--foreground)] group-open:hidden">Show {rest.length} more</summary>
          <Steps items={rest} />
        </details>
      )}
    </>
  );
}

function Inbox({ d }: { d: Dashboard }) {
  if (d.inbox.length === 0)
    return <Empty icon={InboxIcon}>No messages yet. What people write on the site lands here and in Leads.</Empty>;
  return (
    <ul className="space-y-1.5">
      {d.inbox.map((m) => {
        const email = m.contact.includes("@");
        const reply = email
          ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(m.contact)}&su=${encodeURIComponent(`Re: your ${m.kind === "contact" ? "message" : m.kind === "call" ? "call request" : `${m.kind} brief`}`)}`
          : `https://wa.me/${m.contact.replace(/[^\d]/g, "")}`;
        const initials = m.name
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() ?? "")
          .join("");
        return (
          <li key={m.id}>
            <details className="group rounded-2xl bg-[var(--surface)] shadow-[var(--o-shadow-1)]">
              <summary className="flex cursor-pointer list-none items-start gap-3 rounded-2xl p-4">
                <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-[var(--surface-3)] text-[12px] font-semibold text-[var(--ink-2)]">{initials || "?"}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px]">
                    <span className="font-medium text-[var(--foreground)]">{m.name}</span>
                    <span className="rounded-full border border-[var(--line)] px-2 py-px text-[11px] text-[var(--ink-3)]">{m.kind === "contact" ? "Message" : m.kind === "build" ? "Build brief" : m.kind === "call" ? "Call request" : "Hire brief"}</span>
                    {m.status === "new" && (
                      <span className="inline-flex items-center gap-1 text-[11.5px] text-[var(--foreground)]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" /> New
                      </span>
                    )}
                    {m.status === "archived" && <span className="text-[11.5px] text-[var(--ink-3)]">Archived</span>}
                    <span className="ml-auto text-[12px] text-[var(--ink-3)]">{ago(m.at)}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[13px] text-[var(--ink-3)] group-open:hidden">{m.body}</p>
                </div>
              </summary>
              <div className="px-3.5 pb-4 md:pl-[60px]">
                <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[var(--ink-2)]">{m.body}</p>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[12.5px]">
                  <dt className="text-[var(--ink-3)]">Contact</dt>
                  <dd className="text-[var(--foreground)] break-all">{m.contact}</dd>
                  {m.budget && (
                    <>
                      <dt className="text-[var(--ink-3)]">Budget</dt>
                      <dd>{m.budget}</dd>
                    </>
                  )}
                  <dt className="text-[var(--ink-3)]">Received</dt>
                  <dd>{m.at.toUTCString().replace(" GMT", "")}</dd>
                </dl>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a href={reply} target="_blank" rel="noreferrer" className="btn btn-solid !h-9 !px-4 !text-[13px]">
                    {email ? "Reply in Gmail" : "Reply on WhatsApp"}
                  </a>
                  {m.brief && (
                    <a href={m.brief} target="_blank" rel="noreferrer" className="btn btn-line !h-9 !px-4 !text-[13px]">
                      Open the brief
                    </a>
                  )}
                  <span className="mx-1 h-5 w-px bg-[var(--line)]" />
                  {(["replied", "archived", "new"] as const)
                    .filter((s) => s !== m.status)
                    .map((s) => (
                      <form key={s} action={setStatus}>
                        <input type="hidden" name="id" value={m.id} />
                        <input type="hidden" name="status" value={s} />
                        <button className="pill !h-8 !text-[12.5px]">
                          {s === "new" ? (
                            <>
                              <RotateCcw className="w-3 h-3" /> Mark unread
                            </>
                          ) : s === "replied" ? (
                            "Mark replied"
                          ) : (
                            "Archive"
                          )}
                        </button>
                      </form>
                    ))}
                </div>
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}

function Visits({ d, mixed }: { d: Dashboard; mixed: boolean }) {
  if (d.recent.length === 0) return <p className="py-8 text-center text-[13px] text-[var(--ink-3)]">No visits yet. They show up here as people open the site.</p>;
  const first = d.recent.slice(0, 12);
  const rest = d.recent.slice(12);
  return (
    <>
      <VisitRows d={d} rows={first} mixed={mixed} />
      {rest.length > 0 && (
        <details className="group mt-2">
          <summary className="cursor-pointer list-none py-2 text-center text-[12.5px] text-[var(--ink-3)] hover:text-[var(--foreground)] group-open:hidden">Show {rest.length} more</summary>
          <VisitRows d={d} rows={rest} mixed={mixed} />
        </details>
      )}
    </>
  );
}

function VisitRows({ d, rows, mixed }: { d: Dashboard; rows: Dashboard["recent"]; mixed: boolean }) {
  return (
    <ul className="divide-y divide-[var(--line)]">
      {rows.map((s) => {
        const t = d.trail.filter((e) => e.sessionId === s.id);
        return (
          <li key={s.id} className="grid grid-cols-[28px_1fr_auto] gap-3 py-3 first:pt-0">
            <span className="text-[18px] leading-6" aria-hidden>
              {flagEmoji(s.country) || "🌐"}
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13.5px]">
                <span className="font-medium text-[var(--foreground)]">{place(s)}</span>
                <span className="text-[12px] text-[var(--ink-3)]">{ago(s.startedAt)}</span>
                {mixed && <span className="rounded-full border border-[var(--line)] px-1.5 py-px text-[11px] text-[var(--ink-2)]">{SITES[s.site].host}</span>}
                {s.returning && <span className="rounded-full border border-[var(--line)] px-1.5 py-px text-[11px] text-[var(--ink-2)]">Returning</span>}
                {s.alerted && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--o-info)] px-1.5 py-px text-[11px] text-[var(--o-blue)]" title="Sent a notable-visit update to Telegram">
                    <Bell className="w-3 h-3" /> Notable
                  </span>
                )}
              </p>
              {t.length ? <Journey items={t} /> : <p className="mt-1 font-mono text-[11px] text-[var(--ink-3)]">{s.landing}</p>}
            </div>
            <div className="text-right text-[12px] leading-5 text-[var(--ink-3)] md:flex md:items-center md:gap-4">
              <p className="inline-flex items-center gap-1.5 text-[var(--ink-2)]">
                <DeviceIcon d={s.device} /> {s.browser?.split(" ")[0] ?? ""}
              </p>
              <p className="md:w-[110px] truncate">{host(s.referrer)}</p>
              {s.ip && <p className="md:w-[120px] truncate font-mono text-[11px]" title="IP address">{s.ip}</p>}
              <p className="md:w-[56px] tabular-nums text-[var(--ink-2)]">{dur(s.seconds)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default async function SitePage({ searchParams }: { searchParams: Promise<{ test?: string; chat?: string; range?: string; site?: string }> }) {
  if (!(await signedIn())) redirect("/office/login");
  const { test, chat: chatNote, range, site } = await searchParams;
  const r = rangeOf(range);
  const scope = scopeOf(site);
  const ours = scope.id === "main" || scope.id === "all";
  const store = await db();

  let d: Dashboard | null = null;
  let sites: Awaited<ReturnType<typeof bySite>> = [];
  let failed = false;
  if (store) {
    try {
      [d, sites] = await Promise.all([dashboard(store, r.id, scope.id), bySite(store, r.id)]);
    } catch (e) {
      console.error("[office]", e);
      failed = true;
    }
  }

  const note = test ? (test === "sent" ? "Test sent to Telegram." : `Telegram test failed: ${test}`) : chatNote ? (chatNote === "saved" ? "Chat saved. Updates will go there." : `Chat not saved: ${chatNote}`) : null;
  return (
    <Page>
      <PageHead title="Site">{scope.about}</PageHead>
      <div className="space-y-4 md:space-y-5">
        {note && <Note>{note}</Note>}

        {/* one filter row above everything it scopes */}
        <div id="overview" className="flex flex-wrap items-center justify-between gap-3 scroll-mt-20">
          <div className="seg" role="tablist" aria-label="Date range">
            {RANGES.map((x) => (
              <Link key={x.id} href={siteHref(scope.id, x.id)} role="tab" aria-selected={x.id === r.id} className="seg-item inline-flex items-center">
                {x.label}
              </Link>
            ))}
          </div>
          <p className="text-[12px] text-[var(--ink-3)]">Times in UTC, the same as Accra</p>
        </div>

        {d ? (
          <>
            <Sites rows={sites} on={scope.id} range={r.id} short={r.id} />
            <Overview d={d} scope={scope.id} />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5">
              <Panel title={`Visits per ${d.range.bucket}`} className="lg:col-span-8">
                <VisitsChart points={d.points} unit={d.range.bucket} />
              </Panel>
              <Panel title="Where visitors are" className="lg:col-span-4">
                <div className="relative h-[300px] rounded-xl overflow-hidden border border-[var(--line)]">
                  <OfficeMap points={d.located.filter((p) => p.lat != null && p.lng != null).map((p) => ({ lat: p.lat!, lng: p.lng!, n: p.n, label: `${p.city ? decodeURIComponent(p.city) : ""} ${p.country ?? ""}`.trim() }))} />
                </div>
              </Panel>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              <Panel title="Countries">
                <BarList rows={d.countries} fmt={country} />
              </Panel>
              <Panel title="Arrived from">
                <BarList rows={d.referrers} fmt={host} />
              </Panel>
              <Panel title="Top pages">
                <BarList rows={d.pages} fmt={(k) => k ?? "/"} />
              </Panel>
              <Panel title="Devices">
                <BarList rows={d.devices} fmt={(k) => (k ? k[0].toUpperCase() + k.slice(1) : "Unknown")} />
              </Panel>
              <Panel title={ours ? "Played with" : "What they did"} className="md:col-span-2 lg:col-span-2">
                <BarList rows={d.played} fmt={(k) => eventLabel(k)} empty={scope.id === "main" ? "Nobody has played with the desk or the Lab in this range" : "Nobody has tried anything in this range"} />
              </Panel>
            </div>

            {ours && (
              <Panel id="inbox" title={`Inbox${d.unread ? `, ${d.unread} new` : ""}`} className="scroll-mt-20" flush>
                <Inbox d={d} />
              </Panel>
            )}

            <Panel id="visits" title="Latest visits" className="scroll-mt-20" action={<span className="text-[12px] text-[var(--ink-3)]">{d.recent.length} most recent</span>}>
              <Visits d={d} mixed={scope.id === "all"} />
            </Panel>
          </>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-5 items-start">
            <div className="card p-8 md:p-10 lg:col-span-12">
              <p className="text-[13px] text-[var(--ink-3)]">{failed ? "The database is connected but could not be read" : "Not connected yet"}</p>
              <p className="mt-3 text-[28px] font-normal leading-tight tracking-[-0.03em] md:text-[34px]">{failed ? "Check the Supabase connection string" : "Connect Supabase to start counting visits"}</p>
              <p className="mt-3 max-w-[520px] text-[14px] leading-relaxed text-[var(--ink-2)]">
                {failed
                  ? "Tables are created automatically, so this is usually the connection string or the pooler. The server logs say which."
                  : "Add the Supabase connection string in Vercel and redeploy. Visits, messages and the daily digest start straight away, and the tables are created for you."}
              </p>
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}
