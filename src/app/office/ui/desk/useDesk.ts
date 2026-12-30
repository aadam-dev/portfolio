"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cleanNoteDesk, defaultLayout, DEFAULT_WIDGETS, GRID, NOTE_COLORS, noteTitle, pileSpot, STICKER_KINDS, WIDGET_IDS, WORLD, type DeskLayout, type NoteColor, type NoteDesk, type StickerKind, type WidgetBox, type WidgetId } from "@/lib/office/desk";
import { removeItem, saveDesk, saveItem, saveNote } from "../../actions";
import { toast } from "../Toast";
import type { DeskNote, LocalNote } from "./types";

const snap = (n: number) => Math.round(n / GRID) * GRID;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const topZ = (notes: LocalNote[]) => notes.reduce((m, n) => Math.max(m, n.desk.z), 0) + 1;

const place = (notes: DeskNote[]): LocalNote[] => {
  let unplaced = 0;
  return notes.map((n) => {
    const spot = pileSpot(unplaced);
    const desk = n.desk ?? cleanNoteDesk({ ...spot, w: 220, h: 200, c: NOTE_COLORS[unplaced % NOTE_COLORS.length], z: unplaced + 1 })!;
    if (!n.desk) unplaced++;
    return { uid: `n${n.id}`, id: n.id, text: n.text, desk };
  });
};

/**
 * The desk's state: notes and the layout record, changed at once on screen
 * and saved behind (notes one by one, the layout after a short pause).
 */
export function useDesk(serverNotes: DeskNote[], initial: DeskLayout) {
  const [notes, setNotesState] = useState<LocalNote[]>(() => place(serverNotes));
  const [layout, setLayoutState] = useState(initial);
  const [gone, setGone] = useState<number[]>([]);
  const [seen, setSeen] = useState(serverNotes);

  // notes made elsewhere (the palette, another tab) join the desk when the server mentions them
  if (seen !== serverNotes) {
    setSeen(serverNotes);
    const have = new Set(notes.map((n) => n.id));
    const fresh = serverNotes.filter((s) => !have.has(s.id) && !gone.includes(s.id));
    if (fresh.length) setNotesState([...notes, ...place(fresh).map((n, i) => ({ ...n, desk: { ...n.desk, z: notes.length + i + 1 } }))]);
  }

  const notesRef = useRef(notes);
  const layoutRef = useRef(layout);
  useEffect(() => {
    notesRef.current = notes;
    layoutRef.current = layout;
  }, [notes, layout]);

  const created = useRef(new Map<string, Promise<number>>());
  const textTimers = useRef(new Map<string, number>());
  const layoutTimer = useRef<number | null>(null);
  const count = useRef(0);
  const lastColor = useRef<NoteColor>("butter");

  const setNotes = useCallback((next: LocalNote[]) => {
    notesRef.current = next;
    setNotesState(next);
  }, []);

  const flushLayout = useCallback(() => {
    if (layoutTimer.current == null) return;
    window.clearTimeout(layoutTimer.current);
    layoutTimer.current = null;
    saveDesk(layoutRef.current).catch(() => toast("The desk layout did not save. Check the connection."));
  }, []);
  const setLayout = useCallback(
    (next: DeskLayout) => {
      layoutRef.current = next;
      setLayoutState(next);
      if (layoutTimer.current != null) window.clearTimeout(layoutTimer.current);
      layoutTimer.current = window.setTimeout(flushLayout, 500);
    },
    [flushLayout],
  );

  /** A note's database id; for one made a moment ago, once the server has it. Pass the note when it has already left the desk. */
  const idOf = useCallback(async (uid: string, known?: LocalNote) => {
    const n = known ?? notesRef.current.find((x) => x.uid === uid);
    if (n && n.id > 0) return n.id;
    return (await created.current.get(uid)) ?? 0;
  }, []);
  const pushNote = useCallback(
    async (uid: string, v: { text?: string; desk?: Partial<NoteDesk> }) => {
      const id = await idOf(uid);
      if (id) await saveNote({ id, ...v }).catch(() => toast("That note did not save. Check the connection."));
    },
    [idOf],
  );
  const flushText = useCallback(
    (uid: string) => {
      const t = textTimers.current.get(uid);
      if (t == null) return;
      window.clearTimeout(t);
      textTimers.current.delete(uid);
      const n = notesRef.current.find((x) => x.uid === uid);
      if (n) void pushNote(uid, { text: n.text });
    },
    [pushNote],
  );

  useEffect(() => {
    const timers = textTimers.current;
    const flush = () => {
      flushLayout();
      [...timers.keys()].forEach(flushText);
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flushLayout, flushText]);

  const addNote = useCallback(
    (text: string, at?: Partial<NoteDesk>) => {
      const uid = `t${Date.now()}${count.current++}`;
      const i = notesRef.current.length;
      const desk = cleanNoteDesk({ ...pileSpot(i), w: 220, h: 200, r: Math.round((Math.random() * 5 - 2.5) * 10) / 10, c: lastColor.current, ...at, z: topZ(notesRef.current) })!;
      setNotes([...notesRef.current, { uid, id: -1, text, desk }]);
      created.current.set(
        uid,
        saveNote({ text, desk })
          .then((r) => {
            const id = r?.id ?? 0;
            setNotes(notesRef.current.filter((n) => !(n.id === id && n.uid !== uid)).map((n) => (n.uid === uid ? { ...n, id } : n)));
            return id;
          })
          .catch(() => {
            toast("That note did not save. Check the connection.");
            return 0;
          }),
      );
      return uid;
    },
    [setNotes],
  );

  /** Change where a note sits or how it looks. Saved straight away unless told to wait for the gesture to end. */
  const moveNote = useCallback(
    (uid: string, patch: Partial<NoteDesk>, save = true) => {
      const cur = notesRef.current.find((n) => n.uid === uid);
      if (!cur) return;
      const desk = cleanNoteDesk({ ...cur.desk, ...patch })!;
      if (patch.c) lastColor.current = patch.c;
      setNotes(notesRef.current.map((n) => (n.uid === uid ? { ...n, desk } : n)));
      if (save) void pushNote(uid, { desk });
    },
    [setNotes, pushNote],
  );
  const raiseNote = useCallback(
    (uid: string) => {
      const cur = notesRef.current.find((n) => n.uid === uid);
      const max = topZ(notesRef.current) - 1;
      if (cur && cur.desk.z < max) moveNote(uid, { z: max + 1 }, false);
    },
    [moveNote],
  );

  const writeNote = useCallback(
    (uid: string, text: string) => {
      setNotes(notesRef.current.map((n) => (n.uid === uid ? { ...n, text } : n)));
      const old = textTimers.current.get(uid);
      if (old != null) window.clearTimeout(old);
      textTimers.current.set(
        uid,
        window.setTimeout(() => flushText(uid), 600),
      );
    },
    [setNotes, flushText],
  );

  const dropLocal = useCallback(
    (uid: string) => {
      const n = notesRef.current.find((x) => x.uid === uid);
      const t = textTimers.current.get(uid);
      if (t != null) window.clearTimeout(t);
      textTimers.current.delete(uid);
      setNotes(notesRef.current.filter((x) => x.uid !== uid));
      return n;
    },
    [setNotes],
  );

  /** An empty note left behind is thrown away rather than kept. */
  const discardNote = useCallback(
    (uid: string) => {
      const n = dropLocal(uid);
      if (!n) return;
      void idOf(uid, n).then((id) => {
        if (!id) return;
        setGone((g) => [...g, id]);
        void removeItem(id).catch(() => {});
      });
    },
    [dropLocal, idOf],
  );

  const archiveNote = useCallback(
    (uid: string) => {
      flushText(uid);
      const n = dropLocal(uid);
      if (!n) return;
      void idOf(uid, n).then((id) => {
        if (!id) return;
        setGone((g) => [...g, id]);
        const archived = saveNote({ id, text: n.text, desk: { ...n.desk, archived: true } });
        toast("Note archived. It stays under Life, Notes.", {
          label: "Undo",
          run: () => {
            setGone((g) => g.filter((x) => x !== id));
            setNotes([...notesRef.current, { ...n, id }]);
            // after the archive save, and with the note as it is by then: it may have been moved or archived again
            const back = () => {
              const now = notesRef.current.find((x) => x.uid === uid);
              return now && saveNote({ id, desk: { ...now.desk, archived: false } });
            };
            void archived.then(back, back).catch(() => toast("That note did not save. Check the connection."));
          },
        });
      });
    },
    [dropLocal, flushText, idOf, setNotes],
  );

  /** A note dropped on the tasks or leads panel becomes one; the note itself goes. */
  const convertNote = useCallback(
    (uid: string, kind: "task" | "lead") => {
      const n = notesRef.current.find((x) => x.uid === uid);
      if (!n || !n.text.trim()) {
        toast("Write something on the note first.");
        return;
      }
      dropLocal(uid);
      const title = noteTitle(n.text);
      const rest = n.text.trim() === title ? "" : n.text.trim();
      void (async () => {
        try {
          const id = await idOf(uid, n);
          if (id) setGone((g) => [...g, id]);
          const row = await saveItem({ kind, title, status: kind === "task" ? "doing" : "new", data: rest ? { notes: rest } : undefined });
          if (id) await removeItem(id);
          toast(kind === "task" ? "Now a task, in progress" : "Now a new lead", {
            label: "Undo",
            run: () => {
              if (row) void removeItem(row.id).catch(() => {});
              addNote(n.text, n.desk);
            },
          });
        } catch {
          setNotes([...notesRef.current, n]);
          toast("That did not go through. The note is back on the desk.");
        }
      })();
    },
    [addNote, dropLocal, idOf, setNotes],
  );

  const setWidget = useCallback(
    (id: WidgetId, patch: Partial<WidgetBox>) => {
      const l = layoutRef.current;
      const cur = l.widgets[id];
      const next = { ...cur, ...patch };
      next.x = clamp(snap(next.x), 0, WORLD.w - next.w);
      next.y = clamp(snap(next.y), 0, WORLD.h - next.h);
      setLayout({ ...l, widgets: { ...l.widgets, [id]: next } });
    },
    [setLayout],
  );
  const raiseWidget = useCallback(
    (id: WidgetId) => {
      const l = layoutRef.current;
      const max = Math.max(...WIDGET_IDS.map((w) => l.widgets[w].z));
      if (l.widgets[id].z < max) setWidget(id, { z: max + 1 });
    },
    [setWidget],
  );

  const addSticker = useCallback(
    (kind: StickerKind, x: number, y: number) => {
      const l = layoutRef.current;
      if (!STICKER_KINDS.includes(kind) || l.stickers.length >= 60) return;
      const id = `s${Date.now().toString(36)}${count.current++}`.slice(0, 16);
      setLayout({ ...l, stickers: [...l.stickers, { id, kind, x: clamp(x, 0, WORLD.w - 40), y: clamp(y, 0, WORLD.h - 40), r: Math.round(Math.random() * 16 - 8) }] });
    },
    [setLayout],
  );
  const moveSticker = useCallback(
    (id: string, x: number, y: number) => {
      const l = layoutRef.current;
      setLayout({ ...l, stickers: l.stickers.map((s) => (s.id === id ? { ...s, x: clamp(x, 0, WORLD.w - 40), y: clamp(y, 0, WORLD.h - 40) } : s)) });
    },
    [setLayout],
  );
  const removeSticker = useCallback(
    (id: string) => {
      const l = layoutRef.current;
      setLayout({ ...l, stickers: l.stickers.filter((s) => s.id !== id) });
    },
    [setLayout],
  );
  const setOrder = useCallback((order: string[]) => setLayout({ ...layoutRef.current, order }), [setLayout]);

  /** Put everything back in a clean arrangement; with reset, also bring back hidden widgets and clear stickers. */
  const arrange = useCallback(
    (reset: boolean) => {
      const before = { layout: layoutRef.current, notes: notesRef.current };
      const l = layoutRef.current;
      const widgets = structuredClone(DEFAULT_WIDGETS);
      if (!reset) for (const id of WIDGET_IDS) if (l.widgets[id].hidden) widgets[id].hidden = true;
      setLayout(reset ? { ...defaultLayout(), order: l.order } : { ...l, widgets });
      const sorted = [...notesRef.current].sort((a, b) => a.desk.y - b.desk.y || a.desk.x - b.desk.x);
      const next = notesRef.current.map((n) => {
        const i = sorted.indexOf(n);
        return { ...n, desk: cleanNoteDesk({ ...n.desk, ...pileSpot(i), z: i + 1 })! };
      });
      setNotes(next);
      next.forEach((n) => void pushNote(n.uid, { desk: n.desk }));
      toast(reset ? "Desk reset" : "Desk tidied", {
        label: "Undo",
        run: () => {
          setLayout(before.layout);
          const now = new Set(notesRef.current.map((n) => n.uid));
          const back = before.notes.filter((n) => now.has(n.uid)).map((n) => ({ ...notesRef.current.find((x) => x.uid === n.uid)!, desk: n.desk }));
          setNotes(back);
          back.forEach((n) => void pushNote(n.uid, { desk: n.desk }));
        },
      });
    },
    [pushNote, setLayout, setNotes],
  );

  return { notes, layout, addNote, moveNote, raiseNote, writeNote, discardNote, archiveNote, convertNote, setWidget, raiseWidget, addSticker, moveSticker, removeSticker, setOrder, arrange };
}

export type DeskApi = ReturnType<typeof useDesk>;
