"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowUpRight, BellRing, BookOpen, CalendarClock, Clock3, Cloud, CloudFog, CloudLightning, CloudRain, Hammer, House, MessageSquareHeart, PenLine, Radio, Rocket, Sun, TrendingUp, UserRoundPlus, type LucideIcon } from "lucide-react";
import type { WidgetId } from "@/lib/office/desk";
import { saveItem } from "../../actions";
import { kindHref } from "../links";
import { Spark } from "../parts";
import { StatusChip } from "../homes/bits";
import { toast } from "../Toast";
import type { DeskData } from "./types";

export const WIDGET_ICON: Record<WidgetId, LucideIcon> = {
  due: CalendarClock,
  pipeline: TrendingUp,
  leads: UserRoundPlus,
  live: Radio,
  building: Hammer,
  shipped: Rocket,
  reading: BookOpen,
  guests: MessageSquareHeart,
  capture: PenLine,
  clock: Clock3,
  needs: BellRing,
  homes: House,
};

const money = (n: number) => `GHS ${Math.round(n).toLocaleString("en-US")}`;
const TONE: Record<string, string> = { good: "var(--o-good)", warn: "var(--o-warn)", accent: "var(--o-blue)", muted: "var(--ink-4)" };

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-[12.5px] leading-relaxed text-[var(--ink-3)]">{children}</p>;
}
const row = "flex min-h-9 items-center gap-2.5 rounded-lg px-2 -mx-2 text-[13px] hover:bg-[var(--tint)]";

/** What each widget shows. The frame around it (drag, resize, hide) belongs to the desk. */
export function WidgetBody({ id, data, addNote }: { id: WidgetId; data: DeskData; addNote: (text: string) => void }) {
  switch (id) {
    case "due":
      return data.due.length ? (
        <ul>
          {data.due.map((it) => (
            <li key={it.id}>
              <Link href={it.href} className={row}>
                {it.late ? <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--o-bad)]" aria-hidden /> : <CalendarClock className="h-3.5 w-3.5 shrink-0 text-[var(--o-warn)]" aria-hidden />}
                <span className="min-w-0 flex-1 truncate">{it.title}</span>
                <span className="hidden shrink-0 text-[11.5px] text-[var(--ink-3)] min-[420px]:inline">{it.stage}</span>
                <span className={`shrink-0 text-[11.5px] tabular-nums ${it.late ? "text-[var(--o-bad)]" : "text-[var(--o-warn)]"}`}>{it.when}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>Nothing is due. Set a follow-up or a deadline on a lead, a task or a business and it shows up here on the day.</Empty>
      );
    case "pipeline":
      return (
        <div className="flex h-full flex-col">
          <Link href="/office/leads" className="block">
            <p className="text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{money(data.pipeline.open)}</p>
            <p className="mt-1.5 text-[12px] text-[var(--ink-3)]">
              open across {data.pipeline.openCount} lead{data.pipeline.openCount === 1 ? "" : "s"} · {money(data.pipeline.won)} won
            </p>
          </Link>
          <ul className="mt-3 space-y-1.5">
            {data.pipeline.stages.map((s) => (
              <li key={s.id} className="flex items-center gap-2 text-[12.5px]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: TONE[s.tone ?? ""] ?? "var(--ink-3)" }} />
                <span className="flex-1 truncate text-[var(--ink-2)]">{s.label}</span>
                {s.value > 0 && <span className="tabular-nums text-[var(--ink-3)]">{money(s.value)}</span>}
                <span className="w-5 text-right tabular-nums">{s.n}</span>
              </li>
            ))}
          </ul>
          <Link href="/office/outreach" className="mt-auto flex items-center gap-1 pt-3 text-[12px] text-[var(--ink-3)] hover:text-[var(--foreground)]">
            Outreach: {data.pipeline.outreach} businesses, {data.pipeline.toContact} to contact <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      );
    case "leads":
      return data.leads.length ? (
        <ul>
          {data.leads.map((l) => (
            <li key={l.id}>
              <Link href={l.href} className={`${row} !min-h-11 flex-col !items-start justify-center !gap-0`}>
                <span className="w-full truncate font-medium">{l.title}</span>
                {l.contact && <span className="w-full truncate text-[11.5px] text-[var(--ink-3)]">{l.contact}</span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No new leads. Website messages and briefs land here, and you can drop a note on this panel to make one.</Empty>
      );
    case "live":
      return (
        <Link href="/office/site?range=24h" className="flex h-full flex-col">
          <p className="flex items-center gap-2 text-[26px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
            {data.live.now}
            <span className="relative flex h-2 w-2">
              {data.live.now > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--o-good)] opacity-60 motion-reduce:hidden" />}
              <span className="relative h-2 w-2 rounded-full" style={{ background: data.live.now ? "var(--o-good)" : "var(--ink-4)" }} />
            </span>
          </p>
          <p className="mt-1.5 text-[12px] text-[var(--ink-3)]">
            now · {data.live.visits} visit{data.live.visits === 1 ? "" : "s"} from {data.live.people} {data.live.people === 1 ? "person" : "people"} in 24 hours
          </p>
          <div className="mt-auto pt-2">{data.live.days.length > 1 ? <Spark values={data.live.days} w={150} h={30} /> : null}</div>
        </Link>
      );
    case "building":
      return data.building.length || data.doing.length ? (
        <div className="space-y-3">
          {data.building.length > 0 && (
            <ul>
              {data.building.map((p) => (
                <li key={p.id}>
                  <Link href={kindHref("project", p.id)} className={row}>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--o-blue)]" />
                    <span className="truncate">{p.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {data.doing.length > 0 && (
            <div>
              <p className="mb-1 text-[11.5px] text-[var(--ink-3)]">Tasks</p>
              <ul>
                {data.doing.map((d) => (
                  <li key={d.id}>
                    <Link href={kindHref("task", d.id)} className={row}>
                      <span className="h-3 w-3 shrink-0 rounded-[4px] border border-[var(--ink-4)]" />
                      <span className="truncate text-[var(--ink-2)]">{d.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <Empty>Nothing in progress. Drop a note here to start a task.</Empty>
      );
    case "shipped":
      return data.shipped.length ? (
        <ul>
          {data.shipped.map((x) => (
            <li key={x.id}>
              <Link href={kindHref("ship", x.id)} className={row}>
                <span className="truncate">{x.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          Nothing in the last 30 days. Log what goes out under{" "}
          <Link href="/office/projects?tab=shipped" className="text-[var(--ink-2)] underline underline-offset-4">
            Shipped
          </Link>
          .
        </Empty>
      );
    case "reading":
      return data.reading.length ? (
        <ul className="space-y-2">
          {data.reading.map((b) => (
            <li key={b.id}>
              <Link href={kindHref("book", b.id)} className="block rounded-lg px-2 py-1 -mx-2 hover:bg-[var(--tint)]">
                <p className="text-[13px] font-medium leading-snug">{b.title}</p>
                {b.author && <p className="text-[11.5px] text-[var(--ink-3)]">{b.author}</p>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          No book on the go. Pick one from the{" "}
          <Link href="/office/life" className="text-[var(--ink-2)] underline underline-offset-4">
            shelf
          </Link>
          .
        </Empty>
      );
    case "guests":
      return (
        <Link href="/office/guests" className="flex h-full items-center gap-3">
          <span className="text-[26px] font-semibold leading-none tabular-nums" style={{ color: data.guests ? "var(--o-warn)" : undefined }}>
            {data.guests}
          </span>
          <span className="text-[12.5px] leading-snug text-[var(--ink-3)]">{data.guests ? `visitor note${data.guests === 1 ? "" : "s"} or photo${data.guests === 1 ? "" : "s"} waiting for a yes or no` : "Nothing waiting. Visitor notes and selfies queue here."}</span>
          <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-[var(--ink-3)]" aria-hidden />
        </Link>
      );
    case "needs":
      return data.needs.length ? (
        <ul>
          {data.needs.map((n) => (
            <li key={n.key}>
              <Link href={n.href} className={row}>
                <span className="min-w-0 flex-1 truncate">{n.text}</span>
                <span className="o-chip shrink-0" data-tone={n.tone}>
                  {n.why}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>You&apos;re clear. Late work, new leads, client comments and links about to end show up here.</Empty>
      );
    case "homes":
      if (!data.homes) return <Empty>Not connected yet. Settings shows what is missing.</Empty>;
      if (data.homes.error) return <Empty>{data.homes.error}</Empty>;
      return data.homes.homes.length ? (
        <ul>
          {data.homes.homes.map((h) => (
            <li key={h.slug}>
              <Link href={`/office/homes/${h.slug}`} className={row}>
                <span className="min-w-0 flex-1 truncate">{h.name}</span>
                {h.unread > 0 && (
                  <span className="o-chip shrink-0" data-tone="accent">
                    {h.unread} new
                  </span>
                )}
                <StatusChip status={h.status} endsIn={h.endsIn} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No houses yet. A published tour appears here by itself.</Empty>
      );
    case "capture":
      return <Capture addNote={addNote} />;
    case "clock":
      return <AccraClock />;
  }
}

type Into = "note" | "task" | "lead";

function Capture({ addNote }: { addNote: (text: string) => void }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [into, setInto] = useState<Into>("note");
  const [pending, start] = useTransition();
  const add = () => {
    const t = text.trim();
    if (!t) return;
    setText("");
    if (into === "note") return addNote(t);
    start(async () => {
      await saveItem({ kind: into, title: t.split("\n")[0].slice(0, 200), data: t.includes("\n") ? { notes: t } : undefined });
      toast(into === "task" ? "Task added" : "Lead added", { label: "Open", run: () => router.push(kindHref(into)) });
    });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
      className="flex h-full flex-col gap-2.5"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            add();
          }
        }}
        aria-label="Capture a thought"
        placeholder="A thought, a task, a name. Enter to keep it."
        className="o-bare min-h-0 flex-1 resize-none rounded-xl border border-[var(--line)] bg-[var(--tint)] px-3 py-2.5 text-[13.5px] leading-relaxed outline-none placeholder:text-[var(--ink-4)] focus:border-[var(--ink-4)]"
      />
      <div className="flex items-center gap-2">
        <div className="seg !p-[3px]" role="group" aria-label="Keep as">
          {(["note", "task", "lead"] as Into[]).map((k) => (
            <button key={k} type="button" aria-pressed={into === k} onClick={() => setInto(k)} className="seg-item !h-8 !px-3 !text-[12.5px] capitalize">
              {k}
            </button>
          ))}
        </div>
        <button type="submit" disabled={pending || !text.trim()} className="btn btn-solid ml-auto !h-9 !px-4 !text-[13px]">
          {pending ? "Adding…" : "Keep"}
        </button>
      </div>
    </form>
  );
}

const WEATHER: Record<string, [LucideIcon, string]> = { clear: [Sun, "Clear"], cloudy: [Cloud, "Cloudy"], fog: [CloudFog, "Hazy"], storm: [CloudLightning, "Storms"], rain: [CloudRain, "Rain"] };

function AccraClock() {
  const [now, setNow] = useState(() => new Date());
  const [w, setW] = useState<{ temp: number; feels: number; kind: string } | null>(null);
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 20_000);
    let live = true;
    fetch("/api/weather")
      .then((r) => r.json())
      .then((j) => live && j.ok && setW(j))
      .catch(() => {});
    return () => {
      live = false;
      window.clearInterval(t);
    };
  }, []);
  const time = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Accra" });
  const date = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Accra" });
  const [Icon, label] = WEATHER[w?.kind ?? ""] ?? [Cloud, ""];
  return (
    <div className="flex h-full flex-col">
      <p className="text-[32px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{time}</p>
      <p className="mt-1.5 text-[12px] text-[var(--ink-3)]">{date}</p>
      <p className="mt-auto flex items-center gap-2 pt-2 text-[12.5px] text-[var(--ink-2)]">
        {w ? (
          <>
            <Icon className="h-4 w-4 text-[var(--o-warn)]" aria-hidden />
            <span className="tabular-nums">{w.temp}°</span>
            <span className="text-[var(--ink-3)]">
              {label}, feels {w.feels}°
            </span>
          </>
        ) : (
          <span className="text-[var(--ink-4)]">Weather for Accra</span>
        )}
      </p>
    </div>
  );
}
