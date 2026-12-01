import { eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessions, settings } from "@/db/schema";
import { cleanLayout, cleanNoteDesk, DESK_KEY, defaultLayout, noteText } from "@/lib/office/desk";
import { listItems, today } from "@/lib/office/items";
import { KINDS, type Kind } from "@/lib/office/kinds";
import { perDay, stats } from "@/lib/office/stats";
import { pendingGuests } from "@/lib/guests";
import Desk from "../ui/desk/Desk";
import type { DeskData, DeskNote } from "../ui/desk/types";
import { kindHref } from "../ui/links";
import { NoDb } from "../ui/parts";

export const dynamic = "force-dynamic";

const fiveMinutesAgo = () => new Date(Date.now() - 5 * 60e3);
const stageLabel = (k: string, s: string) => KINDS[k as Kind]?.stages.find((x) => x.id === s)?.label ?? s;
const lateness = (d: string, day: string) => {
  const n = Math.round((new Date(day).getTime() - new Date(d).getTime()) / 864e5);
  return n <= 0 ? "today" : `${n} day${n === 1 ? "" : "s"} late`;
};
const text = (v: unknown) => (typeof v === "string" ? v : "");

/** The desk: today's numbers as widgets, with sticky notes on top. */
export default async function Home() {
  const store = await db();
  if (!store) return <NoDb />;
  const t = await today(store);
  const [s, days, guests, live, noteRows, saved] = await Promise.all([
    stats(store, 24).catch(() => null),
    perDay(store, 14).catch(() => []),
    pendingGuests(store).catch(() => 0),
    store
      .select({ n: sql<number>`count(*)::int` })
      .from(sessions)
      .where(gte(sessions.lastSeen, fiveMinutesAgo()))
      .then((r) => r[0]?.n ?? 0)
      .catch(() => 0),
    listItems(store, ["note"]),
    store.select().from(settings).where(eq(settings.key, DESK_KEY)).limit(1).catch(() => []),
  ]);

  let layout = defaultLayout();
  try {
    if (saved[0]) layout = cleanLayout(JSON.parse(saved[0].value));
  } catch {
    // a damaged record falls back to the default arrangement
  }

  const open = t.pipeline.filter((p) => !["won", "lost"].includes(p.status));
  const won = t.pipeline.find((p) => p.status === "won");
  const data: DeskData = {
    hello: new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Accra" }),
    due: t.due.map((it) => ({ id: it.id, kind: it.kind, title: it.title, stage: stageLabel(it.kind, it.status), when: lateness(it.due!, t.day), late: it.due! < t.day, href: kindHref(it.kind as Kind, it.id) })),
    pipeline: {
      open: open.reduce((a, p) => a + p.value, 0),
      openCount: open.reduce((a, p) => a + p.n, 0),
      won: won?.value ?? 0,
      wonCount: won?.n ?? 0,
      outreach: t.outreach.reduce((a, o) => a + o.n, 0),
      toContact: t.outreach.find((o) => o.status === "to-contact")?.n ?? 0,
      stages: KINDS.lead.stages.filter((st) => st.id !== "lost").map((st) => ({ id: st.id, label: st.label, tone: st.tone, n: t.pipeline.find((p) => p.status === st.id)?.n ?? 0, value: t.pipeline.find((p) => p.status === st.id)?.value ?? 0 })),
    },
    leads: t.leads.map((l) => ({ id: l.id, title: l.title, contact: text((l.data as Record<string, unknown>).contact), href: kindHref("lead", l.id) })),
    live: { now: live, visits: s?.totals.sessions ?? 0, people: s?.totals.visitors ?? 0, days: days.map((d) => d.n) },
    building: t.building.map((p) => ({ id: p.id, title: p.title })),
    doing: t.doing.map((d) => ({ id: d.id, title: d.title })),
    shipped: t.shipped.map((x) => ({ id: x.id, title: x.title })),
    reading: t.reading.map((b) => ({ id: b.id, title: b.title, author: text((b.data as Record<string, unknown>).author) })),
    guests,
  };

  const notes: DeskNote[] = [];
  for (const n of noteRows) {
    const d = n.data as Record<string, unknown>;
    const desk = cleanNoteDesk(d.desk) ?? null;
    if (!desk?.archived) notes.push({ id: n.id, text: noteText(n.title, d.body), desk });
  }
  return <Desk data={data} notes={notes} layout={layout} />;
}
