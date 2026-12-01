"use client";

import { useState, useTransition } from "react";
import { Upload } from "lucide-react";
import { importItems, importOutreach } from "../actions";

/**
 * Paste a list (or pick a .csv). With no kind it imports businesses into
 * Outreach (name, sector, area, phone, email, person, notes). With a kind it
 * imports into that board using its header row.
 */
export default function ImportCsv({ kind, hint, example, noun = "item" }: { kind?: string; hint?: string; example?: string; noun?: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const plural = (n: number, w: string) => `${n} ${n === 1 ? w : w.endsWith("s") ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`}`;
  const run = () =>
    start(async () => {
      if (kind) {
        const r = await importItems(kind, text);
        setNote("error" in r && r.error ? r.error : `Added ${plural(r.added, noun)}.${r.skipped ? ` Skipped ${r.skipped} already on the board.` : ""}`);
      } else {
        const r = await importOutreach(text);
        setNote(`Added ${plural(r.added, "business")}.`);
      }
      setText("");
    });
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn btn-line !h-10 !px-4 !text-[13px]">
        <Upload className="w-4 h-4" /> Import a list
      </button>
    );
  return (
    <div className="card w-full p-4 md:p-5">
      <p className="text-[13px] text-[var(--ink-2)]">{hint ?? "Paste rows from a sheet, or pick a CSV file. Columns: name, sector, area, phone, email, person, notes (a header row is fine)."}</p>
      <input
        type="file"
        accept=".csv,text/csv,text/plain"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) setText(await f.text());
        }}
        className="mt-3 block w-full text-[13px] text-[var(--ink-3)] file:mr-3 file:h-9 file:cursor-pointer file:rounded-full file:border file:border-solid file:border-[var(--line-strong)] file:bg-transparent file:px-4 file:text-[13px] file:text-[var(--foreground)]"
      />
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} className="field mt-3 !h-auto py-2.5 font-mono !text-[12.5px]" placeholder={example ?? "name,sector,area,phone\nKoflex Fitness,Fitness,East Legon,+233…"} />
      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={run} disabled={pending || !text.trim()} className="btn btn-solid !h-10 !px-4 !text-[13px]">
          {pending ? "Adding…" : "Add to the board"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-line !h-10 !px-4 !text-[13px]">
          Close
        </button>
        {note && (
          <span role="status" className="text-[12.5px] text-[var(--ink-2)]">
            {note}
          </span>
        )}
      </div>
    </div>
  );
}
