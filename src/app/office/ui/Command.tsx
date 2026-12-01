"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, ExternalLink, ListTodo, LogOut, Search, StickyNote, UserRoundPlus, type LucideIcon } from "lucide-react";
import { KINDS, type Kind } from "@/lib/office/kinds";
import { logout, saveItem, saveNote, searchItems } from "../actions";
import { kindHref, SECTIONS } from "./links";
import { Portal } from "./Sheet";
import { toast } from "./Toast";

let isOpen = false;
const subs = new Set<() => void>();
const set = (v: boolean) => {
  isOpen = v;
  subs.forEach((f) => f());
};
/** Open the palette from anywhere in the Office. */
export const command = { open: () => set(true), close: () => set(false), toggle: () => set(!isOpen) };
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

type Add = "note" | "task" | "lead";
const ADD: { kind: Add; label: string; Icon: LucideIcon; ask: string }[] = [
  { kind: "note", label: "note", Icon: StickyNote, ask: "Write the note, then press Enter" },
  { kind: "task", label: "task", Icon: ListTodo, ask: "Name the task, then press Enter" },
  { kind: "lead", label: "lead", Icon: UserRoundPlus, ask: "Who is the lead? Then press Enter" },
];

interface Entry {
  key: string;
  group: string;
  label: string;
  hint?: string;
  Icon: LucideIcon;
  run: () => void;
}
type Found = { id: number; kind: string; title: string; status: string };

export default function Command() {
  const open = useSyncExternalStore(subscribe, () => isOpen, () => false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        command.toggle();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  // the palette is used all day from the keyboard, so it appears and goes without animation
  return open ? (
    <Portal>
      <Palette />
    </Portal>
  ) : null;
}

function Palette() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [mode, setMode] = useState<Add | null>(null);
  const [at, setAt] = useState(0);
  const [found, setFound] = useState<{ q: string; rows: Found[] }>({ q: "", rows: [] });
  const [busy, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const needle = q.trim();

  useEffect(() => {
    if (mode || needle.length < 2) return;
    let live = true;
    const t = window.setTimeout(() => {
      searchItems(needle)
        .then((rows) => live && setFound({ q: needle, rows }))
        .catch(() => {});
    }, 160);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [needle, mode]);

  const entries = useMemo<Entry[]>(() => {
    const go = (href: string) => () => {
      command.close();
      router.push(href);
    };
    const add = (kind: Add, text: string) => () => {
      const title = text.trim();
      if (!title) {
        setMode(kind);
        setQ("");
        setAt(0);
        return;
      }
      start(async () => {
        if (kind === "note") await saveNote({ text: title }, { refresh: true });
        else await saveItem({ kind, title });
        command.close();
        toast(kind === "note" ? "Note added to the desk" : `${KINDS[kind].label} added`, kind === "note" ? undefined : { label: "Open", run: () => router.push(kindHref(kind)) });
      });
    };
    if (mode) {
      const m = ADD.find((a) => a.kind === mode)!;
      return [{ key: "add", group: `New ${m.label}`, label: needle ? `Add “${needle}”` : m.ask, Icon: m.Icon, run: add(mode, needle) }];
    }
    const low = needle.toLowerCase();
    const out: Entry[] = [];
    for (const r of found.q === needle && needle.length >= 2 ? found.rows : []) {
      const kind = r.kind as Kind;
      const stage = KINDS[kind].stages.find((s) => s.id === r.status)?.label;
      out.push({ key: `i${r.id}`, group: "Found", label: r.title, hint: [KINDS[kind].label, stage !== KINDS[kind].plural ? stage : ""].filter(Boolean).join(" · "), Icon: Search, run: go(kindHref(kind, r.id)) });
    }
    for (const s of SECTIONS) if (!low || s.label.toLowerCase().includes(low)) out.push({ key: s.href, group: "Go to", label: s.label, Icon: s.Icon, run: go(s.href) });
    for (const a of ADD) out.push({ key: `a${a.kind}`, group: "Add", label: needle ? `Add “${needle}” as a ${a.label}` : `New ${a.label}`, Icon: a.Icon, run: add(a.kind, needle) });
    if (!low || "view site".includes(low)) out.push({ key: "site", group: "More", label: "View the site", Icon: ExternalLink, run: () => window.open("/", "_blank", "noopener") });
    if (!low || "sign out".includes(low)) out.push({ key: "out", group: "More", label: "Sign out", Icon: LogOut, run: () => void logout() });
    return out;
  }, [needle, mode, found, router]);

  const cur = Math.min(at, entries.length - 1);
  const move = (d: number) => {
    const n = (cur + d + entries.length) % entries.length;
    setAt(n);
    listRef.current?.querySelector(`[data-i="${n}"]`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-3 pt-[10dvh] md:pt-[14dvh]">
      <div aria-hidden className="absolute inset-0 bg-black/60" onClick={command.close} />
      <div role="dialog" aria-modal="true" aria-label="Search and commands" className="relative flex max-h-[min(560px,76dvh)] w-full max-w-[600px] flex-col overflow-hidden rounded-[20px] border border-[var(--line-strong)] bg-[var(--surface)] shadow-[0_40px_90px_-20px_rgba(0,0,0,0.85)]">
        <div className="flex items-center gap-3 border-b border-[var(--line)] px-4">
          {mode ? <span className="shrink-0 rounded-lg bg-[var(--accent)] px-2 py-1 text-[12px] font-medium text-[var(--on-accent)]">New {mode}</span> : <Search className="h-4 w-4 shrink-0 text-[var(--ink-3)]" aria-hidden />}
          <input
            ref={input}
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setAt(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                move(1);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                move(-1);
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (!busy) entries[cur]?.run();
              } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                if (mode) setMode(null);
                else command.close();
              } else if (e.key === "Backspace" && mode && !q) setMode(null);
            }}
            role="combobox"
            aria-expanded="true"
            aria-controls="office-command-list"
            aria-activedescendant={entries[cur] ? `cmd-${entries[cur].key}` : undefined}
            aria-label={mode ? `New ${mode}` : "Search or run a command"}
            placeholder={mode ? ADD.find((a) => a.kind === mode)!.ask : "Search everything, jump, or add"}
            className="o-bare h-14 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--ink-4)]"
          />
          <kbd className="o-kbd hidden md:inline-grid">esc</kbd>
        </div>
        <ul ref={listRef} id="office-command-list" role="listbox" className="min-h-0 flex-1 overflow-y-auto p-2" data-lenis-prevent>
          {entries.map((e, i) => (
            <li key={e.key} role="presentation">
              {(i === 0 || entries[i - 1].group !== e.group) && <p className="px-3 pb-1 pt-3 text-[11.5px] text-[var(--ink-3)] first:pt-1">{e.group}</p>}
              <button
                type="button"
                id={`cmd-${e.key}`}
                role="option"
                aria-selected={i === cur}
                data-i={i}
                tabIndex={-1}
                onMouseMove={() => i !== cur && setAt(i)}
                onClick={() => !busy && e.run()}
                className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[13.5px] ${i === cur ? "bg-[var(--surface-3)] text-[var(--foreground)]" : "text-[var(--ink-2)]"}`}
              >
                <e.Icon className="h-4 w-4 shrink-0 text-[var(--ink-3)]" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{e.label}</span>
                {e.hint && <span className="shrink-0 text-[12px] text-[var(--ink-3)]">{e.hint}</span>}
                {i === cur && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-[var(--ink-3)]" aria-hidden />}
              </button>
            </li>
          ))}
          {!entries.length && <li className="px-3 py-8 text-center text-[13px] text-[var(--ink-3)]">Nothing matches. Try a name, a business or a word from a note.</li>}
        </ul>
        <p className="hidden items-center gap-3 border-t border-[var(--line)] px-4 py-2.5 text-[11.5px] text-[var(--ink-3)] md:flex">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="o-kbd">↑</kbd>
            <kbd className="o-kbd">↓</kbd> move
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="o-kbd">↵</kbd> choose
          </span>
          <span className="ml-auto">{busy ? "Adding…" : "Opens with ⌘K or Ctrl K"}</span>
        </p>
      </div>
    </div>
  );
}
