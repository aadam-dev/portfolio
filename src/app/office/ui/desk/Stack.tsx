"use client";

import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { Archive, EyeOff, GripVertical, Plus } from "lucide-react";
import { NOTE_COLORS, WIDGET_IDS, WIDGET_LABEL, type NoteColor, type WidgetId } from "@/lib/office/desk";
import { Page } from "../parts";
import { WidgetMenu } from "./Toolbar";
import type { DeskData, LocalNote } from "./types";
import type { DeskApi } from "./useDesk";
import { WIDGET_ICON, WidgetBody } from "./Widgets";

const PAPER: Record<NoteColor, string> = { butter: "#f3db8a", peach: "#f5ba8e", sage: "#b7d6a5", sky: "#a6cde6", rose: "#efb1c0" };

function Item({ id, label, calm, children }: { id: string; label: string; calm: boolean; children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, transition: calm ? null : undefined });
  const handle = (
    <button ref={setActivatorNodeRef} type="button" {...attributes} {...listeners} aria-label={`Reorder ${label}`} className="o-drag grid h-9 w-8 shrink-0 place-items-center rounded-lg text-current opacity-50">
      <GripVertical className="h-4 w-4" aria-hidden />
    </button>
  );
  return (
    <li ref={setNodeRef} style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, transition: transition ?? undefined, zIndex: isDragging ? 5 : undefined }} className={`relative ${isDragging ? "opacity-90" : ""}`}>
      {children(handle)}
    </li>
  );
}

function NoteRow({ n, desk, handle }: { n: LocalNote; desk: DeskApi; handle: React.ReactNode }) {
  return (
    <div className="o-note flex flex-col !rounded-[4px_4px_4px_14px]" data-c={n.desk.c} data-touch="true" data-note={n.uid}>
      <div className="flex h-10 items-center gap-0.5 pl-1 pr-2">
        {handle}
        {NOTE_COLORS.map((c) => (
          <button key={c} type="button" aria-label={`${c} paper`} aria-pressed={n.desk.c === c} onClick={() => desk.moveNote(n.uid, { c })} className="grid h-9 w-7 place-items-center">
            <span className="o-swatch" aria-pressed={n.desk.c === c} style={{ background: PAPER[c] }} />
          </button>
        ))}
        <button type="button" aria-label="Archive this note" onClick={() => desk.archiveNote(n.uid)} className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-[rgba(33,27,18,0.65)]">
          <Archive className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <textarea
        value={n.text}
        aria-label="Note text"
        placeholder="Write it down"
        onChange={(e) => desk.writeNote(n.uid, e.target.value)}
        onBlur={() => !n.text.trim() && desk.discardNote(n.uid)}
        rows={Math.min(12, Math.max(3, n.text.split("\n").length + 1))}
        className="o-bare resize-none bg-transparent px-4 pb-2 text-[15px] font-medium leading-[1.42] outline-none placeholder:text-[rgba(33,27,18,0.4)]"
      />
      <div className="flex gap-1.5 px-3 pb-3">
        {(["task", "lead"] as const).map((k) => (
          <button key={k} type="button" onClick={() => desk.convertNote(n.uid, k)} className="o-press h-8 rounded-full border border-[rgba(33,27,18,0.25)] px-3 text-[12px] font-medium text-[rgba(33,27,18,0.8)]">
            Make it a {k}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Phones and reduced motion: the same notes and widgets as one list you can reorder. */
export default function Stack({ desk, data, headline, calm }: { desk: DeskApi; data: DeskData; headline: string; calm: boolean }) {
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const { layout, notes } = desk;
  const noteBy = new Map(notes.map((n) => [`n:${n.uid}`, n]));
  // the saved order names notes by id; ones made a moment ago are still known by their local key
  const keyOf = (k: string) => (k.startsWith("n:") ? `n:${notes.find((n) => `n:${n.id}` === k)?.uid ?? ""}` : k);
  const saved = layout.order.map(keyOf).filter((k) => (k.startsWith("w:") ? !layout.widgets[k.slice(2) as WidgetId]?.hidden && (WIDGET_IDS as readonly string[]).includes(k.slice(2)) : noteBy.has(k)));
  const fresh = [...noteBy.keys()].filter((k) => !saved.includes(k)).reverse();
  const keys = [...fresh, ...saved];

  const end = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const next = arrayMove(keys, keys.indexOf(String(e.active.id)), keys.indexOf(String(e.over.id)));
    const stored = next.map((k) => (k.startsWith("n:") ? `n:${noteBy.get(k)?.id ?? 0}` : k)).filter((k) => !k.endsWith(":0") && !k.includes(":-"));
    desk.setOrder([...stored, ...WIDGET_IDS.filter((w) => layout.widgets[w].hidden).map((w) => `w:${w}`)]);
  };

  return (
    <Page>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] text-[var(--ink-3)]">{data.hello}</p>
          <h1 className="mt-1 text-[26px] font-semibold leading-[1.12] tracking-[-0.025em] md:text-[30px]">{headline}</h1>
        </div>
        <div className="flex items-center gap-1 rounded-2xl border border-[var(--line-strong)] bg-[var(--surface)] p-1">
          <button type="button" onClick={() => desk.addNote("")} className="o-tool !bg-[var(--foreground)] !text-[var(--background)]">
            <Plus className="h-4 w-4" aria-hidden /> Note
          </button>
          <WidgetMenu layout={layout} toggle={(id) => desk.setWidget(id, { hidden: !layout.widgets[id].hidden })} />
        </div>
      </header>
      <DndContext id="office-stack" sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
        <SortableContext items={keys} strategy={rectSortingStrategy}>
          <ul className="grid grid-cols-1 items-start gap-3 min-[900px]:grid-cols-2 min-[1500px]:grid-cols-3">
            {keys.map((k) => {
              const n = noteBy.get(k);
              if (n)
                return (
                  <Item key={k} id={k} label="note" calm={calm}>
                    {(handle) => <NoteRow n={n} desk={desk} handle={handle} />}
                  </Item>
                );
              const id = k.slice(2) as WidgetId;
              const Icon = WIDGET_ICON[id];
              return (
                <Item key={k} id={k} label={WIDGET_LABEL[id]} calm={calm}>
                  {(handle) => (
                    <section aria-label={WIDGET_LABEL[id]} data-widget={id} className="o-widget flex flex-col">
                      <header className="flex h-11 items-center gap-1 pl-1.5 pr-2 text-[var(--ink-2)]">
                        {handle}
                        <Icon className="h-4 w-4 text-[var(--ink-3)]" aria-hidden />
                        <h2 className="ml-1 flex-1 truncate text-[12.5px] font-medium">{WIDGET_LABEL[id]}</h2>
                        <button type="button" onClick={() => desk.setWidget(id, { hidden: true })} aria-label={`Hide ${WIDGET_LABEL[id]}`} className="o-press grid h-9 w-9 place-items-center rounded-lg text-[var(--ink-3)]">
                          <EyeOff className="h-4 w-4" aria-hidden />
                        </button>
                      </header>
                      <div className={`px-4 pb-4 ${id === "capture" ? "h-[168px]" : id === "clock" || id === "live" ? "min-h-[104px]" : ""}`}>
                        <WidgetBody id={id} data={data} addNote={(text) => desk.addNote(text)} />
                      </div>
                    </section>
                  )}
                </Item>
              );
            })}
          </ul>
        </SortableContext>
      </DndContext>
    </Page>
  );
}
