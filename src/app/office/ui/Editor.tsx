"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, CircleAlert, Flag, LoaderCircle, Plus, Trash2, X } from "lucide-react";
import { KINDS, type Field, type Kind } from "@/lib/office/kinds";
import { addNote, itemHistory, leadStage, removeItem, saveItem } from "../actions";
import Sheet, { useLast } from "./Sheet";

export interface Row {
  id: number;
  kind: string;
  title: string;
  status: string;
  priority: number;
  due: string | null;
  projectId: number | null;
  data: Record<string, unknown>;
  sort: number;
  createdAt: Date;
  updatedAt: Date;
}

type Check = { text: string; done: boolean };
type Draft = { title: string; status: string; due: string; projectId: number | null; priority: number; data: Record<string, unknown> };
type Sync = "saved" | "waiting" | "saving" | "failed";

/** Edit one item in a sheet beside the board. Changes save themselves; history and notes sit below. */
export default function Editor({ row, projects = [], onClose }: { row: Row | null; projects?: { id: number; title: string }[]; onClose: () => void }) {
  const shown = useLast(row);
  const flushRef = useRef<() => void>(() => {});
  const close = useCallback(() => {
    flushRef.current();
    onClose();
  }, [onClose]);
  return (
    <Sheet open={!!row} onClose={close} label={shown ? `Edit ${shown.title}` : "Edit"}>
      {shown && <Body key={shown.id} row={shown} projects={projects} onClose={close} flushRef={flushRef} />}
    </Sheet>
  );
}

function Body({ row, projects, onClose, flushRef }: { row: Row; projects: { id: number; title: string }[]; onClose: () => void; flushRef: React.RefObject<() => void> }) {
  const kind = row.kind as Kind;
  const def = KINDS[kind];
  const [v, setV] = useState<Draft>({ title: row.title, status: row.status, due: row.due ?? "", projectId: row.projectId, priority: row.priority ?? 0, data: row.data ?? {} });
  const [sync, setSync] = useState<Sync>("saved");
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<{ at: string; text: string }[] | null>(null);
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const saved = useRef({ json: JSON.stringify(v), status: row.status });
  const latest = useRef(v);
  const timer = useRef<number | null>(null);
  const saving = useRef<Promise<void> | null>(null);

  const loadHistory = useCallback(() => {
    itemHistory(row.id)
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [row.id]);
  useEffect(loadHistory, [loadHistory]);

  const save = useCallback(async () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
    // Serialize saves to avoid overlapping writes that can finish out of order
    if (saving.current) {
      await saving.current;
    }
    const run = async () => {
      const d = latest.current;
      const json = JSON.stringify(d);
      if (json === saved.current.json) return;
      setSync("saving");
      try {
        const moved = d.status !== saved.current.status;
        if (kind === "lead" && moved) await leadStage(row.id, d.status);
        await saveItem({ id: row.id, kind, title: d.title, status: d.status, due: d.due, projectId: d.projectId, priority: d.priority, data: d.data });
        saved.current = { json, status: d.status };
        setSync(JSON.stringify(latest.current) === json ? "saved" : "waiting");
        if (moved) loadHistory();
      } catch {
        setSync("failed");
      }
    };
    const p = run().finally(() => {
      if (saving.current === p) saving.current = null;
    });
    saving.current = p;
    await p;
  }, [kind, row.id, loadHistory]);

  useEffect(() => {
    flushRef.current = () => void save();
    return () => {
      flushRef.current = () => {};
    };
  }, [flushRef, save]);

  const change = (patch: Partial<Draft>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setV(next);
    setSync("waiting");
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void save(), 700);
  };
  const setField = (k: string, value: unknown) => change({ data: { ...latest.current.data, [k]: value } });

  const log = () => {
    const text = note.trim();
    if (!text) return;
    setNote("");
    start(async () => {
      await addNote(row.id, text);
      loadHistory();
    });
  };

  return (
    <>
      <header className="flex shrink-0 items-center gap-3 border-b border-[var(--line)] px-5 py-3 md:px-6">
        <p className="text-[12.5px] text-[var(--ink-3)]">{def.label}</p>
        <p className="ml-auto inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-3)]" aria-live="polite">
          {sync === "saved" && (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--o-good)]" aria-hidden /> Saved
            </>
          )}
          {sync === "waiting" && "Editing…"}
          {sync === "saving" && (
            <>
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden /> Saving
            </>
          )}
          {sync === "failed" && (
            <button type="button" onClick={() => void save()} className="inline-flex items-center gap-1.5 text-[var(--o-bad)] underline underline-offset-4">
              <CircleAlert className="h-3.5 w-3.5" aria-hidden /> Not saved. Try again
            </button>
          )}
        </p>
        <button type="button" onClick={onClose} aria-label="Close" className="o-press grid h-9 w-9 place-items-center rounded-xl border border-[var(--line)] text-[var(--ink-2)] hover:bg-[var(--tint)]">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-4 md:px-6" data-lenis-prevent>
        <textarea
          value={v.title}
          onChange={(e) => change({ title: e.target.value.replace(/\n/g, " ") })}
          aria-label="Title"
          rows={Math.min(4, Math.max(1, Math.ceil(v.title.length / 30)))}
          className="o-bare w-full resize-none bg-transparent text-[22px] font-semibold leading-snug tracking-[-0.015em] outline-none"
        />

        <div className="mt-4 grid grid-cols-2 gap-3">
          {def.stages.length > 1 && (
            <label className="block">
              <span className="label">Stage</span>
              <select value={v.status} onChange={(e) => change({ status: e.target.value })} className="field mt-1">
                {def.stages.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {def.due && (
            <label className="block">
              <span className="label">{def.due}</span>
              <input type="date" value={v.due} onChange={(e) => change({ due: e.target.value })} className="field mt-1" />
            </label>
          )}
          {def.project && (
            <label className="block">
              <span className="label">Project</span>
              <select value={v.projectId ?? ""} onChange={(e) => change({ projectId: e.target.value ? Number(e.target.value) : null })} className="field mt-1">
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {def.stages.length > 1 && (
            <div>
              <span className="label">Priority</span>
              <button type="button" aria-pressed={v.priority > 0} onClick={() => change({ priority: v.priority > 0 ? 0 : 1 })} className={`o-press mt-1 flex h-11 w-full items-center gap-2 rounded-[var(--radius-field)] border px-3 text-[14px] ${v.priority > 0 ? "border-[var(--accent)] text-[var(--foreground)]" : "border-[var(--line-strong)] text-[var(--ink-3)]"}`}>
                <Flag className={`h-4 w-4 ${v.priority > 0 ? "fill-[var(--accent)] text-[var(--accent)]" : ""}`} aria-hidden />
                {v.priority > 0 ? "High" : "Normal"}
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {def.fields.map((f) => (
            <FieldInput key={f.key} f={f} value={v.data[f.key]} onChange={(x) => setField(f.key, x)} />
          ))}
        </div>

        {kind === "project" && typeof v.data.caseStudy === "string" && (
          <a href={v.data.caseStudy} target="_blank" rel="noreferrer" className="mt-3 inline-block text-[13px] text-[var(--ink-2)] underline underline-offset-4">
            Open the case study
          </a>
        )}

        <h3 className="mt-8 text-[13px] font-medium text-[var(--ink-2)]">History</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            log();
          }}
          className="mt-2 flex gap-2"
        >
          <input value={note} onChange={(e) => setNote(e.target.value)} aria-label="Add a note to the history" placeholder="Called, sent the proposal, met at the shop…" className="field !h-10 !text-[13.5px]" />
          <button type="submit" disabled={pending || !note.trim()} className="btn btn-line !h-10 shrink-0 !px-4 !text-[13px]">
            {pending ? "Adding…" : "Add"}
          </button>
        </form>
        <ol className={`relative mt-4 space-y-3 ${history?.length ? "pl-5 before:absolute before:bottom-1 before:left-[4.5px] before:top-1.5 before:w-px before:bg-[var(--line-strong)]" : ""}`}>
          {history === null ? (
            <li className="text-[12.5px] text-[var(--ink-3)]">Loading…</li>
          ) : history.length ? (
            history.map((h, i) => (
              <li key={i} className="relative text-[12.5px] leading-snug">
                <span className={`absolute -left-5 top-[5px] h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] ${i === 0 ? "bg-[var(--foreground)]" : "bg-[var(--ink-4)]"}`} />
                <span className="text-[var(--ink-2)]">{h.text}</span>
                <span className="ml-2 whitespace-nowrap tabular-nums text-[var(--ink-3)]">{new Date(h.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
              </li>
            ))
          ) : (
            <li className="text-[12.5px] text-[var(--ink-3)]">Nothing yet. Stage changes and your notes collect here.</li>
          )}
        </ol>
      </div>

      <footer className="flex shrink-0 items-center gap-2 border-t border-[var(--line)] px-5 py-3 md:px-6">
        {sure ? (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  if (timer.current != null) window.clearTimeout(timer.current);
                  latest.current = JSON.parse(saved.current.json);
                  await removeItem(row.id);
                  onClose();
                })
              }
              className="btn !h-10 bg-[#d03b3b] !px-4 !text-[13px] text-white"
            >
              <Trash2 className="h-4 w-4" aria-hidden /> {pending ? "Deleting…" : "Delete for good"}
            </button>
            <button type="button" onClick={() => setSure(false)} className="btn btn-line !h-10 !px-4 !text-[13px]">
              Keep it
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setSure(true)} className="o-press inline-flex h-10 items-center gap-2 rounded-full px-3 text-[13px] text-[var(--ink-3)] hover:text-[var(--o-bad)]">
            <Trash2 className="h-4 w-4" aria-hidden /> Delete
          </button>
        )}
        <button type="button" onClick={onClose} className="btn btn-solid ml-auto !h-10 !px-5 !text-[13px]">
          Done
        </button>
      </footer>
    </>
  );
}

function FieldInput({ f, value, onChange }: { f: Field; value: unknown; onChange: (v: unknown) => void }) {
  if (f.type === "checklist") {
    const list = Array.isArray(value) ? (value as Check[]) : [];
    return (
      <div>
        <span className="label">
          {f.label}
          {list.length > 0 && (
            <span className="ml-2 tabular-nums">
              {list.filter((c) => c.done).length}/{list.length}
            </span>
          )}
        </span>
        <ul className="mt-1.5 space-y-0.5">
          {list.map((c, i) => (
            <li key={i} className="group flex items-center gap-2.5">
              <button type="button" onClick={() => onChange(list.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} aria-pressed={c.done} aria-label={c.done ? "Mark not done" : "Mark done"} className={`o-press grid h-5 w-5 shrink-0 place-items-center rounded-md border ${c.done ? "border-[var(--o-good)] bg-[var(--o-good)]" : "border-[var(--ink-4)]"}`}>
                {c.done && <Check className="h-3.5 w-3.5 text-[#0b0a08]" strokeWidth={3} aria-hidden />}
              </button>
              <input value={c.text} onChange={(e) => onChange(list.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} aria-label={`Step ${i + 1}`} className={`o-bare h-9 flex-1 bg-transparent text-[13.5px] outline-none ${c.done ? "text-[var(--ink-3)] line-through" : ""}`} />
              <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label="Remove" className="grid h-8 w-8 place-items-center rounded-lg text-[var(--ink-4)] hover:bg-[var(--tint)] hover:text-[var(--foreground)]">
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => onChange([...list, { text: "", done: false }])} className="mt-1 inline-flex h-9 items-center gap-1.5 text-[12.5px] text-[var(--ink-3)] hover:text-[var(--foreground)]">
          <Plus className="h-3.5 w-3.5" aria-hidden /> Add a step
        </button>
      </div>
    );
  }
  const v = typeof value === "string" ? value : "";
  return (
    <label className="block">
      <span className="label">{f.label}</span>
      {f.type === "select" ? (
        <select value={v} onChange={(e) => onChange(e.target.value)} className="field mt-1">
          <option value="">Not set</option>
          {f.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : f.type === "textarea" ? (
        <textarea value={v} onChange={(e) => onChange(e.target.value)} rows={4} className="field mt-1 !h-auto py-2.5 leading-relaxed" placeholder={f.placeholder} />
      ) : (
        <input type={f.type === "money" ? "text" : f.type} inputMode={f.type === "money" ? "decimal" : undefined} value={v} onChange={(e) => onChange(e.target.value)} className="field mt-1" placeholder={f.placeholder} />
      )}
    </label>
  );
}
