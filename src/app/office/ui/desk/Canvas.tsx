"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DndContext, KeyboardSensor, MouseSensor, pointerWithin, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Archive, EyeOff, X } from "lucide-react";
import { GRID, NOTE_COLORS, NOTE_MAX, NOTE_MIN, noteTitle, WIDGET_IDS, WIDGET_LABEL, widgetMin, WORLD, type NoteColor, type Sticker, type WidgetBox, type WidgetId } from "@/lib/office/desk";
import { STICKER_NAME, StickerArt } from "./Stickers";
import Toolbar from "./Toolbar";
import type { DeskData, LocalNote } from "./types";
import type { DeskApi } from "./useDesk";
import { WIDGET_ICON, WidgetBody } from "./Widgets";

const COLOR_NAME: Record<NoteColor, string> = { butter: "Butter", peach: "Peach", sage: "Sage", sky: "Sky", rose: "Rose" };
const PAPER: Record<NoteColor, string> = { butter: "#f3db8a", peach: "#f5ba8e", sage: "#b7d6a5", sky: "#a6cde6", rose: "#efb1c0" };
/** which panel turns a dropped note into what */
const DROP: Partial<Record<WidgetId, "task" | "lead">> = { building: "task", leads: "lead" };
const snap = (n: number) => Math.round(n / GRID) * GRID;
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/** Drag a corner: reports the size as it changes and once more when the pointer lets go. */
function useResize(size: { w: number; h: number }, onSize: (w: number, h: number, done: boolean) => void) {
  const from = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      from.current = { x: e.clientX, y: e.clientY, w: size.w, h: size.h };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const f = from.current;
      if (f) onSize(f.w + e.clientX - f.x, f.h + e.clientY - f.y, false);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const f = from.current;
      if (!f) return;
      from.current = null;
      onSize(f.w + e.clientX - f.x, f.h + e.clientY - f.y, true);
    },
    onPointerCancel: () => {
      from.current = null;
    },
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
    onKeyDown: (e: React.KeyboardEvent) => {
      const d = { ArrowRight: [GRID, 0], ArrowLeft: [-GRID, 0], ArrowDown: [0, GRID], ArrowUp: [0, -GRID] }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      onSize(size.w + d[0], size.h + d[1], true);
    },
  };
}

function NoteCard({ n, desk, editing, setEditing }: { n: LocalNote; desk: DeskApi; editing: boolean; setEditing: (uid: string | null) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `n:${n.uid}`, disabled: editing });
  const area = useRef<HTMLTextAreaElement>(null);
  const d = n.desk;
  useEffect(() => {
    if (!editing) return;
    const el = area.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);
  const resize = useResize(d, (w, h, done) => desk.moveNote(n.uid, { w: Math.min(NOTE_MAX.w, Math.max(NOTE_MIN.w, w)), h: Math.min(NOTE_MAX.h, Math.max(NOTE_MIN.h, h)) }, done));
  const move = transform ? `translate3d(${transform.x}px, ${transform.y}px, 0) ` : "";
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...(editing ? {} : listeners)}
      aria-label={`Note: ${noteTitle(n.text)}. Space to move, Enter to write.`}
      data-note={n.uid}
      data-c={d.c}
      data-lift={isDragging || editing}
      onClick={() => !editing && setEditing(n.uid)}
      onPointerDownCapture={() => desk.raiseNote(n.uid)}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && e.key === "Enter" && !isDragging) {
          e.preventDefault();
          setEditing(n.uid);
        } else listeners?.onKeyDown?.(e);
      }}
      className={`o-note absolute flex flex-col ${editing ? "" : "o-drag"}`}
      style={{ left: d.x, top: d.y, width: d.w, height: d.h, zIndex: isDragging ? 100000 : 1000 + d.z, transform: `${move}rotate(${editing ? 0 : d.r}deg)${isDragging ? " scale(1.03)" : ""}` }}
    >
      <div className="o-note-tools flex h-8 shrink-0 items-center gap-1 px-2">
        {NOTE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${COLOR_NAME[c]} paper`}
            aria-pressed={d.c === c}
            onClick={(e) => {
              e.stopPropagation();
              desk.moveNote(n.uid, { c });
            }}
            className="grid h-6 w-5 place-items-center"
          >
            <span className="o-swatch" aria-pressed={d.c === c} style={{ background: PAPER[c] }} />
          </button>
        ))}
        <button
          type="button"
          aria-label="Archive this note"
          title="Archive"
          onClick={(e) => {
            e.stopPropagation();
            desk.archiveNote(n.uid);
          }}
          className="ml-auto grid h-6 w-6 place-items-center rounded-md text-[rgba(33,27,18,0.6)] hover:bg-[rgba(33,27,18,0.1)] hover:text-[#211b12]"
        >
          <Archive className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>
      <textarea
        ref={area}
        value={n.text}
        readOnly={!editing}
        tabIndex={editing ? 0 : -1}
        aria-label="Note text"
        placeholder="Write it down"
        onChange={(e) => desk.writeNote(n.uid, e.target.value)}
        onBlur={() => {
          setEditing(null);
          if (!n.text.trim()) desk.discardNote(n.uid);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        className={`o-bare min-h-0 flex-1 resize-none bg-transparent px-3.5 pb-4 text-[14.5px] font-medium leading-[1.42] outline-none placeholder:text-[rgba(33,27,18,0.4)] ${editing ? "" : "pointer-events-none"}`}
      />
      <span {...resize} role="slider" tabIndex={0} aria-label="Resize note" aria-valuenow={Math.round(d.w)} aria-valuemin={NOTE_MIN.w} aria-valuemax={NOTE_MAX.w} className="o-resize text-[#211b12]" />
    </div>
  );
}

function WidgetFrame({ id, box, desk, data, noteDragging, addNote }: { id: WidgetId; box: WidgetBox; desk: DeskApi; data: DeskData; noteDragging: boolean; addNote: (text: string) => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } = useDraggable({ id: `w:${id}` });
  const into = DROP[id];
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: `drop:${into ?? id}`, disabled: !into || !noteDragging });
  const [mw, mh] = widgetMin(id);
  const resize = useResize(box, (w, h, done) => desk.setWidget(id, { w: Math.min(900, Math.max(mw, done ? snap(w) : w)), h: Math.min(900, Math.max(mh, done ? snap(h) : h)) }));
  const Icon = WIDGET_ICON[id];
  return (
    <section
      ref={(el) => {
        setNodeRef(el);
        setDropRef(el);
      }}
      aria-label={WIDGET_LABEL[id]}
      data-widget={id}
      data-lift={isDragging}
      data-drop={isOver}
      onPointerDownCapture={() => desk.raiseWidget(id)}
      className="o-widget absolute flex flex-col overflow-hidden"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h, zIndex: isDragging ? 900 : Math.min(800, box.z), transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined }}
    >
      <header className="flex h-11 shrink-0 items-center gap-1 pl-4 pr-2">
        <div ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Move ${WIDGET_LABEL[id]}`} className="o-drag flex h-full min-w-0 flex-1 items-center gap-2 rounded-lg">
          <Icon className="h-4 w-4 shrink-0 text-[var(--ink-3)]" aria-hidden />
          <h2 className="truncate text-[12.5px] font-medium text-[var(--ink-2)]">{WIDGET_LABEL[id]}</h2>
        </div>
        <button type="button" onClick={() => desk.setWidget(id, { hidden: true })} aria-label={`Hide ${WIDGET_LABEL[id]}`} title="Hide" className="o-widget-tools o-press grid h-7 w-7 place-items-center rounded-lg text-[var(--ink-3)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]">
          <EyeOff className="h-3.5 w-3.5" aria-hidden />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4" data-lenis-prevent>
        <WidgetBody id={id} data={data} addNote={addNote} />
      </div>
      {isOver && into && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-[17px] bg-[var(--o-float)]">
          <p className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[12.5px] font-semibold text-[var(--on-accent)]">Drop to make a {into}</p>
        </div>
      )}
      <span {...resize} role="slider" tabIndex={0} aria-label={`Resize ${WIDGET_LABEL[id]}`} aria-valuenow={Math.round(box.w)} aria-valuemin={mw} aria-valuemax={900} className="o-resize text-[var(--ink-2)]" />
    </section>
  );
}

function StickerItem({ s, desk }: { s: Sticker; desk: DeskApi }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `s:${s.id}` });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`${STICKER_NAME[s.kind]} sticker. Space to move, Delete to remove.`}
      onKeyDown={(e) => {
        if (e.key === "Delete" || e.key === "Backspace") {
          e.preventDefault();
          desk.removeSticker(s.id);
        } else listeners?.onKeyDown?.(e);
      }}
      className="o-drag group absolute"
      style={{ left: s.x, top: s.y, zIndex: isDragging ? 990 : 950, transform: `${transform ? `translate3d(${transform.x}px, ${transform.y}px, 0) ` : ""}rotate(${s.r}deg)${isDragging ? " scale(1.06)" : ""}` }}
    >
      <StickerArt kind={s.kind} />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Remove ${STICKER_NAME[s.kind]} sticker`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => desk.removeSticker(s.id)}
        className="absolute -right-2 -top-2 hidden h-5 w-5 place-items-center rounded-full border border-[var(--line-strong)] bg-[var(--surface-3)] text-[var(--ink-2)] group-hover:grid group-focus-visible:grid"
      >
        <X className="h-3 w-3" aria-hidden />
      </button>
    </div>
  );
}

/** The desk itself: a wide surface you pan around, with notes, widgets and stickers placed where you left them. */
export default function Canvas({ desk, data, headline }: { desk: DeskApi; data: DeskData; headline: string }) {
  const view = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [panning, setPanning] = useState(false);
  const pan = useRef<{ x: number; y: number; l: number; t: number } | null>(null);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }), useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }), useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }));
  const { addNote } = desk;

  const centre = useCallback((w: number, h: number) => {
    const v = view.current;
    const jitter = () => Math.round(Math.random() * 60 - 30);
    return v ? { x: v.scrollLeft + v.clientWidth / 2 - w / 2 + jitter(), y: v.scrollTop + v.clientHeight / 2 - h / 2 + jitter() } : { x: 500, y: 300 };
  }, []);
  const newNote = useCallback(
    (at?: { x: number; y: number }) => {
      const uid = addNote("", at ?? centre(220, 200));
      setEditing(uid);
    },
    [addNote, centre],
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      newNote();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [newNote]);

  const end = (e: DragEndEvent) => {
    setActive(null);
    const [type, id] = String(e.active.id).split(/:(.*)/);
    const { x: dx, y: dy } = e.delta;
    if (type === "n") {
      const n = desk.notes.find((x) => x.uid === id);
      const into = e.over ? String(e.over.id).replace("drop:", "") : null;
      if (!n) return;
      if (into === "task" || into === "lead") return desk.convertNote(id, into);
      if (dx || dy) desk.moveNote(id, { x: n.desk.x + dx, y: n.desk.y + dy });
    } else if (type === "w") {
      const b = desk.layout.widgets[id as WidgetId];
      if (b && (dx || dy)) desk.setWidget(id as WidgetId, { x: b.x + dx, y: b.y + dy });
    } else if (type === "s") {
      const s = desk.layout.stickers.find((x) => x.id === id);
      if (s) desk.moveSticker(id, s.x + dx, s.y + dy);
    }
  };

  const shown = WIDGET_IDS.filter((id) => !desk.layout.widgets[id].hidden);
  return (
    <div className="o-desk relative h-[100dvh] overflow-hidden">
      <div ref={view} data-lenis-prevent data-desk-view className="o-scroll-none absolute inset-0 overflow-auto overscroll-contain">
        <DndContext
          id="office-desk"
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={(e) => setActive(String(e.active.id))}
          onDragEnd={end}
          onDragCancel={() => setActive(null)}
        >
          <div
            data-desk-world
            data-pan={panning}
            className="o-world relative"
            style={{ width: WORLD.w, height: WORLD.h }}
            onDoubleClick={(e) => {
              if (e.target !== e.currentTarget) return;
              const r = e.currentTarget.getBoundingClientRect();
              newNote({ x: e.clientX - r.left - 110, y: e.clientY - r.top - 40 });
            }}
            onPointerDown={(e) => {
              if (e.target !== e.currentTarget || e.button !== 0 || e.pointerType === "touch" || !view.current) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              pan.current = { x: e.clientX, y: e.clientY, l: view.current.scrollLeft, t: view.current.scrollTop };
            }}
            onPointerMove={(e) => {
              const p = pan.current;
              if (!p || !view.current) return;
              if (!panning && Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y) > 4) setPanning(true);
              view.current.scrollLeft = p.l - (e.clientX - p.x);
              view.current.scrollTop = p.t - (e.clientY - p.y);
            }}
            onPointerUp={() => {
              pan.current = null;
              setPanning(false);
            }}
            onPointerCancel={() => {
              pan.current = null;
              setPanning(false);
            }}
          >
            {shown.map((id) => (
              <WidgetFrame key={id} id={id} box={desk.layout.widgets[id]} desk={desk} data={data} noteDragging={!!active?.startsWith("n:")} addNote={(text) => addNote(text, centre(220, 200))} />
            ))}
            {desk.layout.stickers.map((s) => (
              <StickerItem key={s.id} s={s} desk={desk} />
            ))}
            {desk.notes.map((n) => (
              <NoteCard key={n.uid} n={n} desk={desk} editing={editing === n.uid} setEditing={setEditing} />
            ))}
          </div>
        </DndContext>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[2000] flex items-start justify-between gap-4 bg-gradient-to-b from-[var(--o-desk)] via-[color-mix(in_srgb,var(--o-desk)_82%,transparent)] to-transparent px-6 pb-8 pt-5 lg:px-10">
        <div className="min-w-0">
          <p className="text-[14px] text-[var(--ink-3)]">{data.hello}</p>
          <h1 className="mt-1 truncate text-[30px] font-normal leading-tight tracking-[-0.035em] lg:text-[38px]">{headline}</h1>
        </div>
        <Toolbar
          layout={desk.layout}
          onNote={() => newNote()}
          onSticker={(k) => {
            const c = centre(64, 64);
            desk.addSticker(k, c.x, c.y);
          }}
          onToggle={(id) => desk.setWidget(id, { hidden: !desk.layout.widgets[id].hidden })}
          onTidy={() => desk.arrange(false)}
          onReset={() => desk.arrange(true)}
        />
      </div>
      {!desk.notes.length && <p className="pointer-events-none absolute bottom-5 left-1/2 z-[1999] -translate-x-1/2 rounded-full border border-[var(--line)] bg-[var(--o-float)] px-4 py-2 text-[12.5px] text-[var(--ink-3)]">Double-click the desk or press N for a sticky note. Drag the empty desk to look around.</p>}
    </div>
  );
}
