"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ExternalLink, LogOut, MoreHorizontal, Search } from "lucide-react";
import { logout } from "../actions";
import { command } from "./Command";
import { SECTIONS } from "./links";
import Sheet from "./Sheet";

const SPRING = { type: "spring", duration: 0.32, bounce: 0.12 } as const;

function LiveDot({ live }: { live: number }) {
  return (
    <span className="relative flex h-2 w-2">
      {live > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--o-good)] opacity-60 motion-reduce:hidden" />}
      <span className="relative h-2 w-2 rounded-full" style={{ background: live ? "var(--o-good)" : "var(--ink-4)" }} />
    </span>
  );
}

/** The way around the Office: a slim rail on a desktop, a floating dock on a phone. */
export default function Nav({ live }: { live: number }) {
  const path = usePathname();
  const calm = useReducedMotion();
  const [more, setMore] = useState(false);
  const on = (h: string) => (h === "/office" ? path === "/office" : path.startsWith(h));
  const dock = SECTIONS.filter((s) => s.dock);
  const rest = SECTIONS.filter((s) => !s.dock);
  const restOn = rest.some((s) => on(s.href));
  const item = "o-tipped o-press relative flex h-11 w-11 items-center justify-center rounded-[14px] min-[1800px]:w-full min-[1800px]:justify-start min-[1800px]:gap-3 min-[1800px]:px-3";
  const wide = "hidden text-[13.5px] min-[1800px]:inline";

  return (
    <>
      <nav aria-label="Office" className="fixed inset-y-0 left-0 z-40 hidden w-16 flex-col items-center border-r border-[var(--line)] bg-[var(--o-rail)] px-2.5 py-3 md:flex min-[1800px]:w-52 min-[1800px]:items-stretch min-[1800px]:px-3">
        <Link href="/office" aria-label="Aadam, Office" className="mb-3 flex h-11 items-center justify-center gap-2.5 min-[1800px]:justify-start min-[1800px]:px-3">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[var(--accent)] text-[14px] font-bold text-[var(--on-accent)]">A</span>
          <span className="hidden text-[14px] font-semibold min-[1800px]:inline">Office</span>
        </Link>
        <button type="button" onClick={command.open} aria-label="Search and commands" className={`${item} mb-2 text-[var(--ink-3)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]`}>
          <Search className="h-[18px] w-[18px]" aria-hidden />
          <span className={wide}>Search</span>
          <kbd className="o-kbd ml-auto hidden min-[1800px]:inline-grid">⌘K</kbd>
          <span className="o-tip">Search · ⌘K</span>
        </button>
        <ul className="flex flex-col gap-1">
          {SECTIONS.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link href={href} aria-current={on(href) ? "page" : undefined} className={`${item} ${on(href) ? "text-[var(--foreground)]" : "text-[var(--ink-3)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]"}`}>
                {on(href) && <motion.span layoutId={calm ? undefined : "o-rail-on"} transition={SPRING} className="absolute inset-0 rounded-[14px] bg-[var(--surface-3)] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]" />}
                <Icon className="relative h-[18px] w-[18px]" aria-hidden />
                <span className={`relative ${wide}`}>{label}</span>
                <span className="o-tip">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-col gap-1">
          <Link href="/office/site" className={`${item} text-[var(--ink-2)] hover:bg-[var(--tint)]`} aria-label={`${live} on the site now`}>
            <span className="flex flex-col items-center gap-1 min-[1800px]:flex-row min-[1800px]:gap-3">
              <LiveDot live={live} />
              <span className="text-[11px] tabular-nums leading-none min-[1800px]:text-[13.5px]">
                {live}
                <span className="hidden min-[1800px]:inline"> on the site now</span>
              </span>
            </span>
            <span className="o-tip">{live} on the site now</span>
          </Link>
          <Link href="/" target="_blank" className={`${item} text-[var(--ink-3)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]`} aria-label="View site">
            <ExternalLink className="h-[18px] w-[18px]" aria-hidden />
            <span className={wide}>View site</span>
            <span className="o-tip">View site</span>
          </Link>
          <form action={logout}>
            <button className={`${item} text-[var(--ink-3)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]`} aria-label="Sign out">
              <LogOut className="h-[18px] w-[18px]" aria-hidden />
              <span className={wide}>Sign out</span>
              <span className="o-tip">Sign out</span>
            </button>
          </form>
        </div>
      </nav>

      {/* phones: five targets that float above the page; the rest sit behind More */}
      <nav aria-label="Office" className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(10px+env(safe-area-inset-bottom))] md:hidden">
        <ul className="flex w-full max-w-[420px] items-stretch justify-between rounded-[22px] border border-[var(--line-strong)] bg-[rgba(22,19,15,0.92)] p-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl">
          {dock.map(({ href, label, Icon }) => (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={on(href) ? "page" : undefined} className={`o-press relative flex h-[52px] flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] ${on(href) ? "text-[var(--foreground)]" : "text-[var(--ink-3)]"}`}>
                {on(href) && <motion.span layoutId={calm ? undefined : "o-dock-on"} transition={SPRING} className="absolute inset-0 rounded-2xl bg-[var(--surface-3)]" />}
                <Icon className="relative h-[19px] w-[19px]" aria-hidden />
                <span className="relative leading-none">{label}</span>
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={`o-press relative flex h-[52px] w-full flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] ${restOn ? "text-[var(--foreground)]" : "text-[var(--ink-3)]"}`}>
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
          <ul className="mt-3 grid grid-cols-4 gap-2">
            {rest.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link href={href} onClick={() => setMore(false)} aria-current={on(href) ? "page" : undefined} className={`o-press flex h-[76px] flex-col items-center justify-center gap-2 rounded-2xl border text-[12px] ${on(href) ? "border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--foreground)]" : "border-[var(--line)] text-[var(--ink-2)]"}`}>
                  <Icon className="h-5 w-5" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center gap-2">
            <Link href="/office/site" onClick={() => setMore(false)} className="flex h-11 flex-1 items-center gap-2.5 rounded-2xl border border-[var(--line)] px-4 text-[13px] text-[var(--ink-2)]">
              <LiveDot live={live} /> {live} on the site now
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
