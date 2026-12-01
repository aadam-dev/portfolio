"use client";

import type { DeskLayout } from "@/lib/office/desk";
import { useMedia } from "../Sheet";
import Canvas from "./Canvas";
import Stack from "./Stack";
import type { DeskData, DeskNote } from "./types";
import { useDesk } from "./useDesk";

/** The Office home: a free canvas on a desktop, a reorderable list on phones and for reduced motion. */
export default function Desk({ data, notes, layout }: { data: DeskData; notes: DeskNote[]; layout: DeskLayout }) {
  const phone = useMedia("(max-width: 767px)");
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const desk = useDesk(notes, layout);
  const n = data.due.length;
  const headline = n ? `${n} thing${n === 1 ? "" : "s"} need${n === 1 ? "s" : ""} you today` : "Nothing is overdue";
  // until the browser says which it is, hold the surface rather than draw the wrong one
  if (phone === null || calm === null) return <div className="o-desk h-[100dvh]" aria-busy="true" />;
  return phone || calm ? <Stack desk={desk} data={data} headline={headline} calm={calm} /> : <Canvas desk={desk} data={data} headline={headline} />;
}
