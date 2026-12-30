"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ExternalLink, LogOut, Moon, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Search, Sun } from "lucide-react";
import { logout } from "../actions";
import { command } from "./Command";
import { AREAS, whereAmI, type Area } from "./links";
import Mark from "@/components/site/Mark";
import Sheet from "./Sheet";
import { useLook } from "./Shell";
import { useUnread } from "./alerts/device";

const SPRING = { type: "spring", duration: 0.32, bounce: 0.12 } as const;
export type Counts = Record<string, number>;

function LiveDot({ live }: { live: number }) {
  return (
    <span className="relative flex h-2 w-2">
      {live > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--o-good)] opacity-60 motion-reduce:hidden" />}
      <span className="relative h-2 w-2 rounded-full" style={{ background: live ? "var(--o-good)" : "var(--ink-4)" }} />
    </span>
  );
}

function Unread({ n, className }: { n: number; className: string }) {
  if (!n) return null;
  return (
    <span className={`absolute grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--accent)] px-1 text-[10.5px] font-semibold leading-none tabular-nums text-[var(--on-accent)] ${className}`}>
      {n > 99 ? "99+" : n}
      <span className="sr-only"> unread</span>
    </span>
  );
}

function useHere() {
  const path = usePathname();
  const tab = useSearchParams().get("tab");
  return whereAmI(path, tab);
}

/** Around the Office: areas on a rail, an area's pages in a side menu, and a bar on phones. */
export default function Nav({ live, counts }: { live: number; counts: Counts }) {
  const { area, page } = useHere();
  const { mode, menu, setMode, setMenu } = useLook();
  const calm = useReducedMotion();
  const unread = useUnread(counts.alerts ?? 0);
  const [more, setMore] = useState(false);
  const dock = AREAS.filter((a) => a.dock);
  const rest = AREAS.filter((a) => !a.dock);
  const restOn = rest.some((a) => a === area);
  const otherMode = mode === "dark" ? "light" : "dark";
  const ModeIcon = mode === "dark" ? Sun : Moon;
  const small = "o-tipped o-press relative grid h-11 w-11 place-items-center rounded-[14px] text-[var(--ink-3)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]";

  const railArea = (a: Area) => {
    const on = a === area;
    const badge = a.pages.reduce((n, p) => n + (p.count === "guests" ? (counts.guests ?? 0) : 0), 0);
    return (
      <li key={a.id}>
        <Link href={a.pages[0].href} aria-current={on ? "page" : undefined} className={`o-press relative flex h-[54px] w-[60px] flex-col items-center justify-center gap-1 rounded-[16px] ${on ? "text-[var(--foreground)]" : "text-[var(--ink-3)] hover:text-[var(--foreground)]"}`}>
          {on && <motion.span layoutId={calm ? undefined : "o-rail-on"} transition={SPRING} className="absolute inset-0 rounded-[16px] bg-[var(--o-on)] shadow-[var(--o-shadow-1)]" />}
          <a.Icon className="relative h-[18px] w-[18px]" strokeWidth={on ? 2.1 : 1.8} aria-hidden />
          <span className="relative text-[11px] font-medium leading-none">{a.label}</span>
          {a.id === "alerts" && <Unread n={unread} className="right-1.5 top-1" />}
          {badge > 0 && <span className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-[var(--accent)]" aria-label={`${badge} waiting`} />}
        </Link>
      </li>
    );
  };

  return (
    <>
      <nav aria-label="Areas" className="fixed inset-y-0 left-0 z-40 hidden w-[76px] flex-col items-center py-3 md:flex">
        <Link href="/office" aria-label="Office, home" className="group mb-3 grid h-11 w-11 place-items-center">
          <span className="grid h-9 w-9 place-items-center rounded-[12px] bg-[#121110] text-[#f2eee6]"><Mark size={24} accent="#ff5b1f" /></span>
        </Link>
        <ul className="flex flex-col gap-1">
          {AREAS.filter((a) => !a.foot).map(railArea)}
        </ul>
        <div className="mt-auto flex flex-col items-center gap-0.5">
          <button type="button" onClick={command.open} aria-label="Search and commands" className={small}>
            <Search className="h-[18px] w-[18px]" aria-hidden />
            <span className="o-tip">Search, ⌘K</span>
          </button>
          <button type="button" onClick={() => setMode(otherMode)} aria-label={`Use the ${otherMode} look`} className={small}>
            <ModeIcon className="h-[18px] w-[18px]" aria-hidden />
            <span className="o-tip">Use the {otherMode} look</span>
          </button>
          <Link href="/" target="_blank" className={`${small} [@media(max-height:760px)]:hidden`} aria-label="View site">
            <ExternalLink className="h-[18px] w-[18px]" aria-hidden />
            <span className="o-tip">View site</span>
          </Link>
          <form action={logout} className="[@media(max-height:760px)]:hidden">
            <button className={small} aria-label="Sign out">
              <LogOut className="h-[18px] w-[18px]" aria-hidden />
              <span className="o-tip">Sign out</span>
            </button>
          </form>
          <ul>
            {AREAS.filter((a) => a.foot).map(railArea)}
          </ul>
        </div>
      </nav>

      {menu && area && area.pages.length > 1 && (
        <nav aria-label={area.label} className="fixed bottom-3 left-[80px] top-3 z-30 hidden w-[224px] flex-col rounded-[22px] bg-[var(--o-panel)] p-3 lg:flex">
          <div className="flex h-11 items-center justify-between pl-2.5">
            <h2 className="text-[17px] font-medium tracking-[-0.015em]">{area.label}</h2>
            <button type="button" onClick={() => setMenu(false)} aria-label="Hide this menu" className="o-press grid h-9 w-9 place-items-center rounded-xl text-[var(--ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--foreground)]">
              <PanelLeftClose className="h-[17px] w-[17px]" aria-hidden />
            </button>
          </div>
          <button type="button" onClick={command.open} className="o-press mb-3 mt-2 flex h-10 items-center gap-2.5 rounded-xl bg-[var(--surface)] px-3 text-[13px] text-[var(--ink-3)] shadow-[var(--o-shadow-1)]">
            <Search className="h-4 w-4" aria-hidden /> Search <kbd className="o-kbd ml-auto">⌘K</kbd>
          </button>
          <ul className="flex flex-col gap-0.5">
            {area.pages.map((p) => {
              const on = p === page;
              const n = p.count ? counts[p.count] : undefined;
              return (
                <li key={p.href}>
                  <Link href={p.href} aria-current={on ? "page" : undefined} className={`o-press relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] ${on ? "font-medium text-[var(--foreground)]" : "text-[var(--ink-2)] hover:bg-[var(--o-hover)]"}`}>
                    {on && <motion.span layoutId={calm ? undefined : "o-menu-on"} transition={SPRING} className="absolute inset-0 rounded-xl bg-[var(--o-on)] shadow-[var(--o-shadow-1)]" />}
                    <p.Icon className="relative h-4 w-4" aria-hidden />
                    <span className="relative">{p.label}</span>
                    {n !== undefined && <span className="relative ml-auto text-[12px] font-normal tabular-nums text-[var(--ink-3)]">{n}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link href="/office/site" className="mt-auto flex h-10 items-center gap-2.5 rounded-xl px-3 text-[12.5px] text-[var(--ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--foreground)]">
            <LiveDot live={live} /> {live} on your sites now
          </Link>
        </nav>
      )}

      {/* phones: six targets that float above the page; the rest sit behind More */}
      <nav aria-label="Areas" className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(10px+env(safe-area-inset-bottom))] md:hidden">
        <ul className="flex w-full max-w-[420px] items-stretch justify-between rounded-[22px] border border-[var(--line-strong)] bg-[var(--o-float)] p-1.5 shadow-[var(--o-shadow-3)] backdrop-blur-xl">
          {dock.map((a) => {
            const on = a === area;
            return (
              <li key={a.id} className="flex-1">
                <Link href={a.pages[0].href} aria-current={on ? "page" : undefined} className={`o-press relative flex h-[52px] flex-col items-center justify-center gap-1 rounded-2xl text-[11px] ${on ? "font-medium text-[var(--foreground)]" : "text-[var(--ink-3)]"}`}>
                  {on && <motion.span layoutId={calm ? undefined : "o-dock-on"} transition={SPRING} className="absolute inset-0 rounded-2xl bg-[var(--surface-3)]" />}
                  <a.Icon className="relative h-[19px] w-[19px]" aria-hidden />
                  <span className="relative leading-none">{a.label}</span>
                  {a.id === "alerts" && <Unread n={unread} className="left-1/2 top-1 ml-1" />}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={`o-press relative flex h-[52px] w-full flex-col items-center justify-center gap-1 rounded-2xl text-[11px] ${restOn ? "font-medium text-[var(--foreground)]" : "text-[var(--ink-3)]"}`}>
              {restOn && <motion.span layoutId={calm ? undefined : "o-dock-on"} transition={SPRING} className="absolute inset-0 rounded-2xl bg-[var(--surface-3)]" />}
              <MoreHorizontal className="relative h-[19px] w-[19px]" aria-hidden />
              <span className="relative leading-none">More</span>
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={more} onClose={() => setMore(false)} label="More" side="bottom">
        <div className="p-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setMore(false);
              command.open();
            }}
            className="o-press flex h-12 w-full items-center gap-3 rounded-2xl border border-[var(--line-strong)] bg-[var(--tint)] px-4 text-left text-[14px] text-[var(--ink-3)]"
          >
            <Search className="h-4 w-4" aria-hidden /> Search everything, jump, or add
          </button>
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {rest.map((a) => (
              <li key={a.id}>
                <Link href={a.pages[0].href} onClick={() => setMore(false)} aria-current={a === area ? "page" : undefined} className={`o-press flex h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border text-[12.5px] ${a === area ? "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--foreground)]" : "border-[var(--line)] text-[var(--ink-2)]"}`}>
                  <a.Icon className="h-5 w-5" aria-hidden />
                  {a.label}
                </Link>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setMode(otherMode)} className="o-press mt-3 flex h-12 w-full items-center gap-3 rounded-2xl border border-[var(--line)] px-4 text-[13.5px] text-[var(--ink-2)]">
            <ModeIcon className="h-4 w-4" aria-hidden /> Use the {otherMode} look
          </button>
          <div className="mt-2 flex items-center gap-2">
            <Link href="/office/site" onClick={() => setMore(false)} className="flex h-11 flex-1 items-center gap-2.5 rounded-2xl border border-[var(--line)] px-4 text-[13px] text-[var(--ink-2)]">
              <LiveDot live={live} /> {live} on your sites now
            </Link>
            <Link href="/" target="_blank" className="o-press grid h-11 w-11 place-items-center rounded-2xl border border-[var(--line)] text-[var(--ink-2)]" aria-label="View site">
              <ExternalLink className="h-4 w-4" aria-hidden />
            </Link>
            <form action={logout}>
              <button className="o-press grid h-11 w-11 place-items-center rounded-2xl border border-[var(--line)] text-[var(--ink-2)]" aria-label="Sign out">
                <LogOut className="h-4 w-4" aria-hidden />
              </button>
            </form>
          </div>
        </div>
      </Sheet>
    </>
  );
}

/** The page column, and an area's pages as tabs wherever the side menu isn't showing. */
export function Main({ counts, children }: { counts: Counts; children: React.ReactNode }) {
  const { area, page } = useHere();
  const { menu, setMenu } = useLook();
  const many = !!area && area.pages.length > 1;
  return (
    <main id="office-main" className={`min-w-0 md:pl-[76px] ${many && menu ? "lg:pl-[304px]" : ""}`}>
      {many && (
        <div className={`o-scroll-none flex items-center gap-2 overflow-x-auto px-4 pt-4 md:px-8 ${menu ? "lg:hidden" : ""}`}>
          <button type="button" onClick={() => setMenu(true)} aria-label={`Show the ${area.label} menu`} className="o-press hidden h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--foreground)] lg:grid">
            <PanelLeftOpen className="h-[17px] w-[17px]" aria-hidden />
          </button>
          <nav aria-label={`${area.label} pages`} className="seg shrink-0">
            {area.pages.map((p) => (
              <Link key={p.href} href={p.href} aria-current={p === page ? "page" : undefined} className="seg-item inline-flex shrink-0 items-center gap-2">
                {p.label}
                {p.count && counts[p.count] !== undefined && <span className="tabular-nums opacity-60">{counts[p.count]}</span>}
              </Link>
            ))}
          </nav>
        </div>
      )}
      {children}
    </main>
  );
}
