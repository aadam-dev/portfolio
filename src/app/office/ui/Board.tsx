"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, closestCorners, useDroppable, useSensor, useSensors, type DragEndEvent, type DragOverEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, rectSortingStrategy, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { AlertCircle, CalendarClock, Check, Clock3, Copy, ExternalLink, Flag, FolderKanban, GitBranch, Mail, MessageCircle, Plus, Search, Send } from "lucide-react";
import { AGENCY_NEXT, fillTemplate, KINDS, mailLink, waLink, type Kind } from "@/lib/office/kinds";
import { agencyTouch, moveCard, saveItem, touched } from "../actions";
import Editor, { type Row } from "./Editor";
import Sheet, { useLast } from "./Sheet";

const TONE: Record<string, string> = { good: "var(--o-good)", warn: "var(--o-warn)", accent: "var(--o-blue)", muted: "var(--ink-4)" };
const today = () => new Date().toISOString().slice(0, 10);
const days = (d: string) => Math.round((new Date(d).getTime() - new Date(today()).getTime()) / 864e5);
const when = (d: string) => {
  const n = days(d);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n < 0 ? `${-n} days late` : n < 7 ? `in ${n} days` : new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
const s = (v: unknown) => (typeof v === "string" ? v : "");
const colId = (stage: string) => `col:${stage}`;

type Op = { type: "move"; id: number; status: string; sort: number } | { type: "add"; row: Row };
/** while a card is in the air: which ids sit in which column, in order */
type Lanes = Record<string, number[]>;

/** A kanban board for one kind: drag between stages (mouse, touch or keyboard), quick-add, open a card to edit. */
export default function Board({
  kind,
  rows,
  projects = [],
  templates = [],
  stages,
  compact = false,
}: {
  kind: Kind;
  rows: Row[];
  projects?: { id: number; title: string }[];
  templates?: Row[];
  stages?: string[];
  compact?: boolean;
}) {
  const def = KINDS[kind];
  const cols = def.stages.filter((st) => !stages || stages.includes(st.id));
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const [list, apply] = useOptimistic(rows, (cur: Row[], op: Op) =>
    op.type === "move" ? cur.map((r) => (r.id === op.id ? { ...r, status: op.status, sort: op.sort } : r)) : [...cur, op.row],
  );
  const [picked, setPicked] = useState<Row | null>(null);
  const [q, setQ] = useState("");
  const [drag, setDrag] = useState<number | null>(null);
  const [lanes, setLanes] = useState<Lanes | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState<Row | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // a link from the desk or the palette can name a card to open: ?open=12
  const linked = Number(params.get("open"));
  const open = picked ?? (linked ? (rows.find((r) => r.id === linked) ?? null) : null);
  const close = () => {
    setPicked(null);
    if (!linked) return;
    const next = new URLSearchParams(params);
    next.delete("open");
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  };

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return list.filter((r) => !needle || `${r.title} ${Object.values(r.data ?? {}).join(" ")}`.toLowerCase().includes(needle));
  }, [list, q]);
  const byId = useMemo(() => new Map(shown.map((r) => [r.id, r])), [shown]);
  const byStage = (id: string) => shown.filter((r) => r.status === id).sort((a, b) => a.sort - b.sort);
  const projectName = (id: number | null) => projects.find((p) => p.id === id)?.title;
  const laneOf = (l: Lanes, id: number) => Object.keys(l).find((k) => l[k].includes(id));
  const idsOf = (stage: string) => lanes?.[stage] ?? byStage(stage).map((r) => r.id);

  const over = (e: DragOverEvent) => {
    if (!lanes || !e.over) return;
    const id = Number(e.active.id);
    const target = String(e.over.id);
    const from = laneOf(lanes, id);
    const to = target.startsWith("col:") ? target.slice(4) : laneOf(lanes, Number(target));
    if (from == null || to == null || from === to) return;
    // the card crosses into another column: it takes the place of whatever it is over
    const at = target.startsWith("col:") ? lanes[to].length : lanes[to].indexOf(Number(target));
    setLanes({ ...lanes, [from]: lanes[from].filter((x) => x !== id), [to]: [...lanes[to].slice(0, at), id, ...lanes[to].slice(at)] });
  };

  const drop = (e: DragEndEvent) => {
    const l = lanes;
    const id = Number(e.active.id);
    setDrag(null);
    setLanes(null);
    if (!l || !e.over) return;
    const status = laneOf(l, id);
    if (status == null) return;
    let order = l[status];
    const target = String(e.over.id);
    if (!target.startsWith("col:") && Number(target) !== id && order.includes(Number(target))) order = arrayMove(order, order.indexOf(id), order.indexOf(Number(target)));
    const row = byId.get(id);
    const was = byStage(row?.status ?? "").map((r) => r.id);
    if (!row || (row.status === status && was.join() === order.join())) return;
    const idx = order.indexOf(id);
    const prev = byId.get(order[idx - 1])?.sort ?? null;
    const next = byId.get(order[idx + 1])?.sort ?? null;
    const sort = prev != null && next != null ? (prev + next) / 2 : prev != null ? prev + 1 : next != null ? next - 1 : 0;
    start(async () => {
      apply({ type: "move", id, status, sort });
      await moveCard(id, status, prev, next);
    });
  };

  const add = (status: string) => {
    const title = draft.trim();
    if (!title) return setAdding(null);
    setDraft("");
    start(async () => {
      apply({ type: "add", row: { id: -Date.now(), kind, title, status, priority: 0, due: null, projectId: null, data: {}, sort: 1e9, createdAt: new Date(), updatedAt: new Date() } });
      await saveItem({ kind, title, status });
    });
  };

  const lifted = drag != null ? byId.get(drag) : undefined;
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <label className="flex h-10 w-full max-w-[320px] items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-[13px] transition-colors focus-within:border-[var(--ink-4)]">
          <Search className="h-4 w-4 text-[var(--ink-3)]" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${def.plural.toLowerCase()}`} aria-label={`Search ${def.plural.toLowerCase()}`} className="o-bare flex-1 bg-transparent outline-none placeholder:text-[var(--ink-4)]" />
        </label>
        <span className="shrink-0 whitespace-nowrap text-[12px] tabular-nums text-[var(--ink-3)]">
          {shown.length} {shown.length === 1 ? def.label.toLowerCase() : "shown"}
        </span>
      </div>
      <DndContext
        id={`office-board-${kind}`}
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={(e) => {
          setDrag(Number(e.active.id));
          setLanes(Object.fromEntries(cols.map((c) => [c.id, byStage(c.id).map((r) => r.id)])));
        }}
        onDragOver={over}
        onDragEnd={drop}
        onDragCancel={() => {
          setDrag(null);
          setLanes(null);
        }}
      >
        <div className="-mx-4 snap-x overflow-x-auto px-4 pb-3 md:mx-0 md:snap-none md:px-0" data-lenis-prevent>
          <div className="flex items-start gap-3" style={{ minWidth: cols.length > 1 ? cols.length * (compact ? 232 : 272) : undefined }}>
            {cols.map((col) => {
              const ids = idsOf(col.id);
              return (
                <Column key={col.id} id={col.id} label={col.label} tone={TONE[col.tone ?? ""] ?? "var(--ink-3)"} count={ids.length} ids={ids} dragging={drag != null} single={cols.length === 1}>
                  {ids.map((id) => {
                    const r = byId.get(id);
                    if (!r) return null;
                    return (
                      <SortableCard key={id} id={id} locked={id < 0}>
                        <button type="button" onClick={() => id > 0 && setPicked(r)} className="block w-full rounded-[13px] p-3 text-left">
                          <Card kind={kind} r={r} project={projectName(r.projectId)} />
                        </button>
                        {kind === "outreach" && (
                          <div className="-mt-1 flex gap-1.5 px-3 pb-3">
                            <button type="button" onClick={() => setMsg(r)} className="pill !h-8 !px-3 !text-[12px]">
                              <MessageCircle className="h-3.5 w-3.5" /> Message
                            </button>
                          </div>
                        )}
                        {kind === "agency" && <AgencyActions r={r} />}
                      </SortableCard>
                    );
                  })}
                  {!ids.length && adding !== col.id && <li className="grid h-[72px] place-items-center rounded-[14px] border border-dashed border-[var(--line-strong)] px-3 text-center text-[12px] text-[var(--ink-4)]">{drag != null ? "Drop here" : `No ${def.plural.toLowerCase()} here yet`}</li>}
                  <li>
                    {adding === col.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          add(col.id);
                        }}
                      >
                        <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => add(col.id)} onKeyDown={(e) => e.key === "Escape" && (setDraft(""), setAdding(null))} placeholder={`New ${def.label.toLowerCase()}, then Enter`} aria-label={`New ${def.label.toLowerCase()} in ${col.label}`} className="field !h-10 !text-[13.5px]" />
                      </form>
                    ) : (
                      <button type="button" onClick={() => setAdding(col.id)} className="o-press flex h-10 w-full items-center gap-1.5 rounded-xl px-2 text-[12.5px] text-[var(--ink-3)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]">
                        <Plus className="h-3.5 w-3.5" aria-hidden /> Add {def.label.toLowerCase()}
                      </button>
                    )}
                  </li>
                </Column>
              );
            })}
          </div>
        </div>
        <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }}>
          {lifted ? (
            <div className="o-card rotate-[1.5deg] p-3" data-overlay="true">
              <Card kind={kind} r={lifted} project={projectName(lifted.projectId)} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      <Editor row={open} projects={projects} onClose={close} />
      <Composer row={msg} templates={templates} onClose={() => setMsg(null)} />
    </div>
  );
}

function Column({ id, label, tone, count, ids, dragging, single, children }: { id: string; label: string; tone: string; count: number; ids: number[]; dragging: boolean; single: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: colId(id) });
  return (
    <section ref={setNodeRef} aria-label={`${label}, ${count}`} data-col={id} className={`flex min-w-[220px] flex-1 snap-start flex-col rounded-[18px] border p-2 transition-colors duration-150 ${isOver && dragging ? "border-[var(--ink-4)] bg-[var(--surface)]" : "border-[var(--line)] bg-[rgba(18,16,13,0.55)]"} ${single ? "max-w-[720px]" : ""}`}>
      <h3 className="flex h-9 items-center gap-2 px-2 text-[12.5px] font-medium text-[var(--ink-2)]">
        <span className="h-2 w-2 rounded-full" style={{ background: tone }} />
        {label}
        <span className="ml-auto rounded-md bg-[var(--tint)] px-1.5 py-0.5 text-[11.5px] tabular-nums text-[var(--ink-3)]">{count}</span>
      </h3>
      <SortableContext items={ids} strategy={single ? rectSortingStrategy : verticalListSortingStrategy}>
        <ul className={`flex min-h-[40px] flex-col gap-2 ${single ? "md:grid md:grid-cols-2" : ""}`}>{children}</ul>
      </SortableContext>
    </section>
  );
}

function SortableCard({ id, locked, children }: { id: number; locked: boolean; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled: locked });
  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-roledescription="card"
      data-card={id}
      data-ghost={isDragging}
      className={`o-card touch-manipulation ${locked ? "opacity-60" : ""}`}
      style={{ transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined, transition: transition ?? undefined }}
    >
      {children}
    </li>
  );
}

function Card({ kind, r, project }: { kind: Kind; r: Row; project?: string }) {
  const d = r.data ?? {};
  const left = r.due ? days(r.due) : null;
  const closed = ["done", "won", "lost", "not-now", "admitted", "declined"].includes(r.status);
  const tone = left == null || closed ? undefined : left < 0 ? "late" : left <= 1 ? "soon" : undefined;
  const DueIcon = tone === "late" ? AlertCircle : tone === "soon" ? Clock3 : CalendarClock;
  const sub =
    kind === "project"
      ? [s(d.client) !== r.title ? s(d.client) : "", s(d.stack)].filter(Boolean).join(" · ")
      : kind === "lead"
        ? [s(d.contact), s(d.value) && `GHS ${s(d.value)}`].filter(Boolean).join(" · ")
        : kind === "outreach"
          ? [s(d.sector), s(d.area), s(d.channel)].filter(Boolean).join(" · ")
          : kind === "agency"
            ? [s(d.person) && `${s(d.person)}${s(d.role) ? `, ${s(d.role)}` : ""}`, s(d.country)].filter(Boolean).join(" · ") || "No decision-maker yet"
            : kind === "study"
              ? [s(d.area), s(d.hours) && `${s(d.hours)} h a week`].filter(Boolean).join(" · ")
              : kind === "book"
                ? s(d.author)
                : kind === "grad"
                  ? [s(d.school), s(d.country)].filter(Boolean).join(" · ")
                  : kind === "template"
                    ? [s(d.channel), s(d.subject)].filter(Boolean).join(" · ")
                    : "";
  const body = kind === "workout" ? s(d.exercises) : kind === "note" ? s(d.body) : kind === "template" ? s(d.body) : kind === "ship" ? s(d.notes) : "";
  const check = Array.isArray(d.checklist) ? (d.checklist as { done: boolean }[]) : null;
  const done = check?.filter((c) => c.done).length ?? 0;
  const site = kind === "project" && s(d.url) ? s(d.url).replace(/^https?:\/\//, "").split("/")[0] : "";
  const chips = !!(r.due || project || site || s(d.pushed));
  return (
    <>
      <p className="flex items-start gap-1.5 text-[13.5px] font-medium leading-snug text-[var(--foreground)]">
        {r.priority > 0 && <Flag className="mt-[3px] h-3.5 w-3.5 shrink-0 fill-[var(--accent)] text-[var(--accent)]" aria-label="High priority" />}
        <span className="min-w-0 break-words">{r.title}</span>
      </p>
      {sub && <p className="mt-1 truncate text-[12px] text-[var(--ink-3)]">{sub}</p>}
      {kind === "lead" && s(d.next) && <p className="mt-1.5 text-[12px] leading-snug text-[var(--ink-2)]">Next: {s(d.next)}</p>}
      {body && body !== r.title && <p className={`mt-1.5 whitespace-pre-line text-[12px] leading-relaxed text-[var(--ink-2)] ${kind === "workout" ? "line-clamp-5" : "line-clamp-3"}`}>{body}</p>}
      {check && check.length > 0 && (
        <div className="mt-2.5 flex items-center gap-2">
          <div className="h-1 flex-1 rounded-full bg-[rgba(242,238,230,0.07)]">
            <div className="h-full rounded-full" style={{ width: `${(done / check.length) * 100}%`, background: done === check.length ? "var(--o-good)" : "var(--o-blue)" }} />
          </div>
          <span className="text-[11px] tabular-nums text-[var(--ink-3)]">
            {done}/{check.length}
          </span>
        </div>
      )}
      {chips && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {r.due && (
            <span className="o-chip" data-tone={tone} title={KINDS[kind].due}>
              <DueIcon className="h-3 w-3" aria-hidden />
              {when(r.due)}
            </span>
          )}
          {project && (
            <span className="o-chip max-w-full">
              <FolderKanban className="h-3 w-3 shrink-0" aria-hidden />
              <span className="truncate">{project}</span>
            </span>
          )}
          {site && (
            <span className="o-chip max-w-full">
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
              <span className="truncate">{site}</span>
            </span>
          )}
          {kind === "project" && s(d.pushed) && (
            <span className="o-chip" title="Last push">
              <GitBranch className="h-3 w-3" aria-hidden />
              {new Date(s(d.pushed)).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            </span>
          )}
        </div>
      )}
    </>
  );
}

/** Under an agency card: copy the first line to paste into an email, and log a send to move along the cadence. */
function AgencyActions({ r }: { r: Row }) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const d = r.data ?? {};
  const line = s(d.firstLine);
  const step = AGENCY_NEXT[r.status];
  const ready = !!s(d.person) && !!s(d.email);
  if (!line && !step) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-3 pb-3 -mt-1">
      {line && (
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(line).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="pill !h-8 !px-3 !text-[12px]"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? "Copied" : "First line"}
        </button>
      )}
      {step && (
        <button
          type="button"
          disabled={pending || (step.to === "contacted" && !ready)}
          title={step.to === "contacted" && !ready ? "Add the decision-maker and their email first" : undefined}
          onClick={() => start(async () => void (await agencyTouch(r.id)))}
          className="pill !h-8 !px-3 !text-[12px] disabled:opacity-40"
        >
          <Send className="w-3.5 h-3.5" /> {pending ? "Logging…" : step.button}
        </button>
      )}
    </div>
  );
}

/** Pick a template, see the filled message, open WhatsApp or email, and log the touch. */
function Composer({ row, templates, onClose }: { row: Row | null; templates: Row[]; onClose: () => void }) {
  const shown = useLast(row);
  return (
    <Sheet open={!!row} onClose={onClose} label={shown ? `Message ${shown.title}` : "Message"} width={560}>
      {shown && <ComposerBody key={shown.id} row={shown} templates={templates} onClose={onClose} />}
    </Sheet>
  );
}

function ComposerBody({ row, templates, onClose }: { row: Row; templates: Row[]; onClose: () => void }) {
  const d = row.data ?? {};
  const [t, setT] = useState(templates[0]?.id ?? 0);
  const tpl = templates.find((x) => x.id === t);
  const [text, setText] = useState(() => (tpl ? fillTemplate(s(tpl.data.body), row) : ""));
  const [subject, setSubject] = useState(() => (tpl ? fillTemplate(s(tpl.data.subject), row) : ""));
  const [, start] = useTransition();
  const phone = s(d.phone);
  const email = s(d.email);
  const pick = (id: number) => {
    setT(id);
    const x = templates.find((y) => y.id === id);
    if (x) {
      setText(fillTemplate(s(x.data.body), row));
      setSubject(fillTemplate(s(x.data.subject), row));
    }
  };
  const log = (channel: string) => start(async () => void (await touched(row.id, channel)));
  return (
    <div className="overflow-y-auto p-5 md:p-6" data-lenis-prevent>
        <p className="text-[12.5px] text-[var(--ink-3)]">Message</p>
        <p className="text-[18px] font-semibold">{row.title}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {templates.map((x) => (
            <button key={x.id} type="button" onClick={() => pick(x.id)} aria-pressed={t === x.id} className="pill !h-8 !text-[12px]">
              {x.title}
            </button>
          ))}
        </div>
        {tpl?.data.channel === "Email" && <input value={subject} onChange={(e) => setSubject(e.target.value)} className="field mt-3" aria-label="Subject" />}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} className="field mt-3 !h-auto py-3 leading-relaxed" aria-label="Message" />
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={phone ? waLink(phone, text) : undefined} target="_blank" rel="noreferrer" onClick={() => phone && log("WhatsApp")} aria-disabled={!phone} className={`btn btn-solid !h-11 ${phone ? "" : "pointer-events-none opacity-40"}`}>
            <MessageCircle className="w-4 h-4" /> WhatsApp
          </a>
          <a href={email ? mailLink(email, subject || row.title, text) : undefined} onClick={() => email && log("Email")} aria-disabled={!email} className={`btn btn-line !h-11 ${email ? "" : "pointer-events-none opacity-40"}`}>
            <Mail className="w-4 h-4" /> Email
          </a>
          <button type="button" onClick={() => navigator.clipboard?.writeText(text)} className="btn btn-line !h-11">
            Copy
          </button>
          <button type="button" onClick={onClose} className="btn btn-line !h-11 ml-auto">
            Close
          </button>
        </div>
        {!phone && !email && <p className="mt-3 text-[12.5px] text-[var(--ink-3)]">Add a phone number or an email to this business to send from here.</p>}
        <p className="mt-3 text-[12px] text-[var(--ink-3)]">Sending logs a touch, moves “To contact” to “Contacted” and sets a follow-up in 3 days.</p>
    </div>
  );
}
