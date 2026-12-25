import type { NoteDesk } from "@/lib/office/desk";
import type { HomesDesk } from "@/lib/office/homes";

/** Everything the widgets show, shaped on the server from today() and stats(). */
export interface DeskData {
  hello: string;
  due: { id: number; kind: string; title: string; stage: string; when: string; late: boolean; href: string }[];
  pipeline: { open: number; openCount: number; won: number; wonCount: number; outreach: number; toContact: number; stages: { id: string; label: string; n: number; value: number; tone?: string }[] };
  leads: { id: number; title: string; contact: string; href: string }[];
  live: { now: number; visits: number; people: number; days: number[] };
  building: { id: number; title: string }[];
  doing: { id: number; title: string }[];
  shipped: { id: number; title: string }[];
  reading: { id: number; title: string; author: string }[];
  guests: number;
  needs: { key: string; text: string; why: string; tone: "late" | "soon" | "accent"; href: string }[];
  /** null when the homes app isn't connected */
  homes: HomesDesk;
}

/** A note as the server knows it. */
export interface DeskNote {
  id: number;
  text: string;
  desk: NoteDesk | null;
}

/** A note on the desk: always placed, and keyed so a new one keeps its focus when it gets its real id. */
export interface LocalNote {
  uid: string;
  id: number;
  text: string;
  desk: NoteDesk;
}
