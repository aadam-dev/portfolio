import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import type { KindDef } from "@/lib/office/kinds";

/** Status tokens: fixed, never reused for a series, always with an icon and a label. */
export const STATUS = { good: "var(--o-good)", warning: "var(--o-warn)", critical: "var(--o-bad)" };
export const ACCENT = "var(--o-series)";

/** A 12-ish point trend in the de-emphasis hue, with the current period in the accent. */
export function Spark({ values, w = 112, h = 32 }: { values: number[]; w?: number; h?: number }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 6) + 3, h - 3 - (v / max) * (h - 6)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={w} height={h} aria-hidden className="block">
      <path d={d} fill="none" stroke="var(--ink-4)" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r={3} fill={ACCENT} stroke="var(--surface)" strokeWidth={1.5} />
    </svg>
  );
}

/** Change against the previous period: arrow + signed text, coloured by whether up is good. */
export function Delta({ now, before, period, upIsGood = true, fmt, short }: { now: number; before: number; period: string; upIsGood?: boolean; fmt?: (d: number) => string; short?: string }) {
  if (!before && !now) return <p className="mt-2 text-[12px] text-[var(--ink-3)]">No data yet</p>;
  if (!before) return <p className="mt-2 text-[12px] text-[var(--ink-3)]">New this period</p>;
  const pct = ((now - before) / before) * 100;
  const flat = Math.abs(pct) < 0.5;
  const good = flat ? null : pct > 0 === upIsGood;
  const Icon = flat ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  const color = good == null ? "var(--ink-3)" : good ? STATUS.good : STATUS.critical;
  return (
    <p className="mt-2 inline-flex items-center gap-1 whitespace-nowrap text-[12px]" style={{ color }}>
      <Icon className="w-3.5 h-3.5" aria-hidden />
      <span className="font-medium">{flat ? "Flat" : fmt ? fmt(now - before) : `${pct > 0 ? "+" : ""}${Math.round(pct)}%`}</span>
      <span className="text-[var(--ink-3)]">{short ? `vs prior ${short}` : `vs previous ${period}`}</span>
    </p>
  );
}

/** Ranked list with one thin bar per row, value at the tip. One series, one colour. */
export function BarList({ rows, fmt = (k) => k ?? "Unknown", empty = "Nothing yet" }: { rows: { key: string | null; n: number }[]; fmt?: (k: string | null) => string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  const total = rows.reduce((a, r) => a + r.n, 0);
  if (!rows.length) return <p className="py-6 text-center text-[13px] text-[var(--ink-3)]">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const label = fmt(r.key);
        return (
          <li key={r.key ?? "none"} className="group" title={`${label}: ${r.n} (${Math.round((r.n / total) * 100)}%)`}>
            <div className="flex items-baseline justify-between gap-3 text-[13px]">
              <span className="truncate text-[var(--foreground)]">{label}</span>
              <span className="tabular-nums text-[var(--ink-2)]">{r.n}</span>
            </div>
            <div className="mt-1.5 h-[6px] rounded-full bg-[var(--o-track)]">
              <div className="h-full rounded-full transition-[filter] group-hover:brightness-125" style={{ width: `${Math.max(2, (r.n / max) * 100)}%`, background: ACCENT }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Panel({ title, action, children, className = "", id, flush = false }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string; id?: string; flush?: boolean }) {
  // flush: the title sits on the page and the content brings its own card
  if (flush)
    return (
      <section id={id} className={`rounded-[22px] bg-[var(--o-panel)] p-2 ${className}`}>
        <div className="flex h-10 items-center justify-between gap-3 px-3">
          <h2 className="text-[13px] font-medium text-[var(--ink-2)]">{title}</h2>
          {action}
        </div>
        {children}
      </section>
    );
  return (
    <section id={id} className={`card p-5 md:p-6 ${className}`}>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <h2 className="text-[13px] font-medium text-[var(--ink-2)]">{title}</h2>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** The frame every section sits in: one measure, room for the dock on phones. */
export function Page({ children, narrow = false }: { children: React.ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto w-full px-4 pb-32 pt-6 md:px-8 md:pb-14 md:pt-9 ${narrow ? "max-w-[920px]" : "max-w-[1480px]"}`}>{children}</div>;
}

/** A section's name, one line on what it is for, and its actions. */
export function PageHead({ title, children, actions }: { title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mb-6">
      <div className="min-w-0">
        <h1 className="text-[32px] font-normal leading-[1.08] tracking-[-0.035em] md:text-[42px]">{title}</h1>
        {children && <p className="mt-2.5 max-w-[68ch] text-[14px] leading-relaxed text-[var(--ink-3)]">{children}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

const TONE = { good: "var(--o-good)", warn: "var(--o-warn)", accent: "var(--o-blue)", muted: "var(--ink-4)" };

/** How many cards sit in each stage, above a board. `sum` adds a second figure, such as money. */
export function Stages<T extends { status: string }>({ stages, rows, sum }: { stages: KindDef["stages"]; rows: T[]; sum?: (rows: T[]) => string | null }) {
  return (
    <dl className="o-scroll-none -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:rounded-[22px] md:bg-[var(--o-panel)] md:p-2">
      {stages.map((s) => {
        const inStage = rows.filter((r) => r.status === s.id);
        const extra = sum?.(inStage);
        return (
          <div key={s.id} className="min-w-[128px] flex-1 rounded-2xl bg-[var(--surface)] px-4 py-3.5 shadow-[var(--o-shadow-1)]">
            <dt className="flex items-center gap-1.5 whitespace-nowrap text-[12px] text-[var(--ink-3)]">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.tone ? TONE[s.tone] : "var(--ink-3)" }} />
              {s.label}
            </dt>
            <dd className="mt-1 flex items-baseline gap-2">
              <span className="text-[26px] font-normal leading-none tracking-[-0.03em] tabular-nums">{inStage.length}</span>
              {extra && <span className="whitespace-nowrap text-[11.5px] tabular-nums text-[var(--ink-3)]">{extra}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** What an empty section says: what will show up here. */
export function Empty({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="card items-center px-6 py-10 text-center">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-[var(--tint)] text-[var(--ink-3)]">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mx-auto mt-3 max-w-[44ch] text-[13.5px] leading-relaxed text-[var(--ink-3)]">{children}</p>
    </div>
  );
}

/** A small count beside a heading. */
export function Count({ n }: { n: number }) {
  return <span className="rounded-md bg-[var(--tint)] px-1.5 py-0.5 text-[11.5px] tabular-nums text-[var(--ink-2)]">{n}</span>;
}

/** The result of the last action, above the page. */
export function Note({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-2xl bg-[var(--surface)] px-4 py-3 text-[13px] text-[var(--ink-2)] shadow-[var(--o-shadow-1)]">
      {children}
    </p>
  );
}

/** A settings group: what it is on the left, the controls on the right. */
export function Setting({ title, about, children }: { title: string; about: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3 md:grid-cols-[220px_minmax(0,1fr)] md:gap-8">
      <div className="px-1 md:pt-5">
        <h2 className="text-[16px] font-medium tracking-[-0.01em]">{title}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-3)]">{about}</p>
      </div>
      <div className="card p-5 md:p-6">{children}</div>
    </section>
  );
}

/** A line under the tabs that says how this board is meant to be used. */
export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 max-w-[78ch] text-[13px] leading-relaxed text-[var(--ink-3)]">{children}</p>;
}

export function NoDb() {
  return (
    <Page narrow>
      <PageHead title="Not connected yet">The database is not connected. Settings shows what is missing.</PageHead>
    </Page>
  );
}
