/**
 * The desk: where each sticky note, widget and sticker sits. Shared by the
 * server (validation before anything is stored) and the client (the canvas).
 * Notes keep their own placement in `data.desk`; widgets and stickers live in
 * one settings record.
 */
export const DESK_KEY = "office_desk_v1";
export const WORLD = { w: 2400, h: 1500 };
export const GRID = 20;

export const NOTE_COLORS = ["butter", "peach", "sage", "sky", "rose"] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export interface NoteDesk {
  x: number;
  y: number;
  w: number;
  h: number;
  /** rotation in degrees, a few either way */
  r: number;
  c: NoteColor;
  z: number;
  archived?: boolean;
}

export const WIDGET_IDS = ["due", "pipeline", "leads", "live", "building", "shipped", "reading", "guests", "capture", "clock", "needs", "homes"] as const;
export type WidgetId = (typeof WIDGET_IDS)[number];

export const WIDGET_LABEL: Record<WidgetId, string> = {
  due: "Due today",
  pipeline: "Pipeline",
  leads: "New leads",
  live: "Live on the site",
  building: "In progress",
  shipped: "Shipped",
  reading: "Reading",
  guests: "Guests waiting",
  capture: "Quick capture",
  clock: "Accra",
  needs: "Needs you",
  homes: "Homes",
};

export interface WidgetBox {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  hidden?: boolean;
}

export const STICKER_KINDS = ["star", "bolt", "heart", "smile", "ring", "ship", "tape-a", "tape-b", "tape-c", "flag"] as const;
export type StickerKind = (typeof STICKER_KINDS)[number];

export interface Sticker {
  id: string;
  kind: StickerKind;
  x: number;
  y: number;
  r: number;
}

export interface DeskLayout {
  v: 1;
  widgets: Record<WidgetId, WidgetBox>;
  stickers: Sticker[];
  /** the stacked list on phones: "w:due", "n:12" */
  order: string[];
}

const W_MIN: Record<WidgetId, [number, number]> = {
  due: [300, 200],
  pipeline: [260, 200],
  leads: [240, 180],
  live: [200, 140],
  building: [240, 160],
  shipped: [220, 140],
  reading: [200, 140],
  guests: [220, 100],
  capture: [300, 160],
  clock: [200, 140],
  needs: [280, 180],
  homes: [260, 140],
};
export const widgetMin = (id: WidgetId) => W_MIN[id];

export const DEFAULT_WIDGETS: Record<WidgetId, WidgetBox> = {
  due: { x: 40, y: 120, w: 380, h: 300, z: 1 },
  capture: { x: 40, y: 440, w: 380, h: 180, z: 1 },
  guests: { x: 40, y: 640, w: 380, h: 100, z: 1 },
  pipeline: { x: 440, y: 120, w: 300, h: 240, z: 1 },
  building: { x: 440, y: 380, w: 300, h: 200, z: 1 },
  reading: { x: 440, y: 600, w: 300, h: 140, z: 1 },
  leads: { x: 760, y: 120, w: 300, h: 260, z: 1 },
  shipped: { x: 760, y: 400, w: 300, h: 180, z: 1 },
  live: { x: 760, y: 600, w: 300, h: 140, z: 1 },
  clock: { x: 1080, y: 120, w: 260, h: 140, z: 1 },
  // below the first arrangement, so they never land on something already placed there
  needs: { x: 40, y: 760, w: 380, h: 260, z: 1 },
  homes: { x: 440, y: 760, w: 300, h: 260, z: 1 },
};

/** Where the nth unplaced note goes: a loose pile beside the widgets, a new pile every ten. */
export const pileSpot = (i: number) => ({ x: 1092 + Math.floor(i / 10) * 250, y: 290 + (i % 10) * 36, r: [-1.6, 1.2, -0.6, 1.8, -1.1][i % 5] });

export const defaultLayout = (): DeskLayout => ({
  v: 1,
  widgets: structuredClone(DEFAULT_WIDGETS),
  stickers: [],
  order: WIDGET_IDS.map((w) => `w:${w}`),
});

const num = (v: unknown, lo: number, hi: number, fallback: number) => {
  const n = typeof v === "number" ? v : Number.NaN;
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 10) / 10)) : fallback;
};
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export const NOTE_MIN = { w: 150, h: 120 };
export const NOTE_MAX = { w: 520, h: 520 };

/** A note's placement, or nothing if the shape is wrong. Numbers are clamped to the desk. */
export function cleanNoteDesk(v: unknown): NoteDesk | undefined {
  if (!isObj(v)) return undefined;
  const c = (NOTE_COLORS as readonly string[]).includes(String(v.c)) ? (v.c as NoteColor) : "butter";
  const w = num(v.w, NOTE_MIN.w, NOTE_MAX.w, 220);
  const h = num(v.h, NOTE_MIN.h, NOTE_MAX.h, 200);
  const out: NoteDesk = {
    x: num(v.x, 0, WORLD.w - w, 80),
    y: num(v.y, 0, WORLD.h - h, 80),
    w,
    h,
    r: num(v.r, -6, 6, 0),
    c,
    z: num(v.z, 0, 1e9, 1),
  };
  if (v.archived === true) out.archived = true;
  return out;
}

/** The stored layout, repaired: every widget present, every number in range, nothing unknown. */
export function cleanLayout(v: unknown): DeskLayout {
  const base = defaultLayout();
  if (!isObj(v)) return base;
  const ws = isObj(v.widgets) ? v.widgets : {};
  for (const id of WIDGET_IDS) {
    const b = ws[id];
    if (!isObj(b)) continue;
    const d = DEFAULT_WIDGETS[id];
    const [mw, mh] = W_MIN[id];
    const w = num(b.w, mw, 900, d.w);
    const h = num(b.h, mh, 900, d.h);
    base.widgets[id] = { x: num(b.x, 0, WORLD.w - w, d.x), y: num(b.y, 0, WORLD.h - h, d.y), w, h, z: num(b.z, 0, 1e9, 1), ...(b.hidden === true ? { hidden: true } : {}) };
  }
  if (Array.isArray(v.stickers)) {
    base.stickers = v.stickers
      .filter(isObj)
      .filter((s) => (STICKER_KINDS as readonly string[]).includes(String(s.kind)))
      .slice(0, 60)
      .map((s, i) => ({ id: typeof s.id === "string" && /^[a-z0-9]{1,16}$/.test(s.id) ? s.id : `s${i}`, kind: s.kind as StickerKind, x: num(s.x, 0, WORLD.w - 40, 100), y: num(s.y, 0, WORLD.h - 40, 100), r: num(s.r, -30, 30, 0) }));
  }
  if (Array.isArray(v.order)) {
    const seen = new Set<string>();
    const order = v.order.filter((k): k is string => typeof k === "string" && /^(w:[a-z]{2,12}|n:\d{1,12})$/.test(k) && !seen.has(k) && !!seen.add(k)).slice(0, 300);
    for (const id of WIDGET_IDS) if (!seen.has(`w:${id}`)) order.push(`w:${id}`);
    base.order = order;
  }
  return base;
}

/** What a sticky note shows: the body, or the title when that is all there is. */
export function noteText(title: string, body: unknown) {
  const b = typeof body === "string" ? body : "";
  if (!b.trim()) return title === "Note" ? "" : title;
  return b.startsWith(title) || title === "Note" ? b : `${title}\n${b}`;
}
/** A note's title is its first line. */
export const noteTitle = (text: string) => (text.split("\n").find((l) => l.trim()) ?? "").trim().slice(0, 200) || "Note";
