"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, LayoutGrid, Plus, RotateCcw, Sparkles, Sticker as StickerIcon } from "lucide-react";
import { STICKER_KINDS, WIDGET_IDS, WIDGET_LABEL, type DeskLayout, type StickerKind, type WidgetId } from "@/lib/office/desk";
import { STICKER_NAME, StickerArt } from "./Stickers";
import { WIDGET_ICON } from "./Widgets";

/** A small menu under a toolbar button; a click outside or Escape closes it. */
function Menu({ label, icon, children, align = "right" }: { label: string; icon: React.ReactNode; children: (close: () => void) => React.ReactNode; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true" className="o-tool">
        {icon}
        <span className="hidden lg:inline">{label}</span>
        <span className="sr-only lg:hidden">{label}</span>
      </button>
      {open && (
        <div
          className={`absolute top-[calc(100%+8px)] z-[5000] rounded-2xl border border-[var(--line-strong)] bg-[var(--surface-2)] p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.85)] ${align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"}`}
          style={{ animation: "o-pop 160ms cubic-bezier(0.23,1,0.32,1)" }}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function WidgetMenu({ layout, toggle, align }: { layout: DeskLayout; toggle: (id: WidgetId) => void; align?: "left" | "right" }) {
  return (
    <Menu label="Widgets" icon={<LayoutGrid className="h-4 w-4" aria-hidden />} align={align}>
      {() => (
        <ul className="w-[220px]">
          {WIDGET_IDS.map((id) => {
            const Icon = WIDGET_ICON[id];
            const shown = !layout.widgets[id].hidden;
            return (
              <li key={id}>
                <button type="button" role="switch" aria-checked={shown} onClick={() => toggle(id)} className={`flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-[13px] hover:bg-[var(--tint)] ${shown ? "text-[var(--foreground)]" : "text-[var(--ink-3)]"}`}>
                  <Icon className="h-4 w-4 text-[var(--ink-3)]" aria-hidden />
                  <span className="flex-1">{WIDGET_LABEL[id]}</span>
                  {shown ? <Eye className="h-4 w-4 text-[var(--ink-2)]" aria-hidden /> : <EyeOff className="h-4 w-4 text-[var(--ink-4)]" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Menu>
  );
}

export function StickerMenu({ add }: { add: (kind: StickerKind) => void }) {
  return (
    <Menu label="Stickers" icon={<StickerIcon className="h-4 w-4" aria-hidden />}>
      {(close) => (
        <div className="w-[292px]">
          <p className="px-2 pb-2 pt-1 text-[12px] text-[var(--ink-3)]">Pick one and it lands on the desk. Drag it where you like.</p>
          <ul className="grid grid-cols-3 gap-1.5">
            {STICKER_KINDS.map((k) => (
              <li key={k}>
                <button
                  type="button"
                  aria-label={`Add sticker: ${STICKER_NAME[k]}`}
                  onClick={() => {
                    add(k);
                    close();
                  }}
                  className="o-press grid h-[76px] w-full place-items-center overflow-hidden rounded-xl border border-[var(--line)] hover:border-[var(--line-strong)] hover:bg-[var(--tint)]"
                >
                  <StickerArt kind={k} scale={0.66} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Menu>
  );
}

/** The desk's own controls: a new note, the trays, and two ways to put things back. */
export default function Toolbar({ layout, onNote, onSticker, onToggle, onTidy, onReset }: { layout: DeskLayout; onNote: () => void; onSticker: (k: StickerKind) => void; onToggle: (id: WidgetId) => void; onTidy: () => void; onReset: () => void }) {
  return (
    <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-[var(--line-strong)] bg-[rgba(22,19,15,0.9)] p-1 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)] backdrop-blur-md">
      <button type="button" onClick={onNote} className="o-tool !bg-[var(--foreground)] !text-[var(--background)]">
        <Plus className="h-4 w-4" aria-hidden />
        Note
        <kbd className="ml-0.5 hidden rounded-[5px] bg-black/10 px-1.5 text-[11px] font-medium leading-[18px] lg:inline">N</kbd>
      </button>
      <StickerMenu add={onSticker} />
      <WidgetMenu layout={layout} toggle={onToggle} />
      <span aria-hidden className="mx-1 h-5 w-px bg-[var(--line-strong)]" />
      <button type="button" onClick={onTidy} className="o-tool">
        <Sparkles className="h-4 w-4" aria-hidden />
        <span className="hidden lg:inline">Tidy up</span>
        <span className="sr-only lg:hidden">Tidy up</span>
      </button>
      <button type="button" onClick={onReset} className="o-tool">
        <RotateCcw className="h-4 w-4" aria-hidden />
        <span className="hidden xl:inline">Reset</span>
        <span className="sr-only xl:hidden">Reset</span>
      </button>
    </div>
  );
}
