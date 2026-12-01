import { BarChart3, BookOpen, FolderKanban, LayoutDashboard, Megaphone, MessageSquareHeart, Settings, UserRoundPlus, type LucideIcon } from "lucide-react";
import type { Kind } from "@/lib/office/kinds";

export interface Section {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** shown in the phone dock; the rest sit behind More */
  dock?: boolean;
}

export const SECTIONS: Section[] = [
  { href: "/office", label: "Desk", Icon: LayoutDashboard, dock: true },
  { href: "/office/projects", label: "Projects", Icon: FolderKanban, dock: true },
  { href: "/office/leads", label: "Leads", Icon: UserRoundPlus, dock: true },
  { href: "/office/outreach", label: "Outreach", Icon: Megaphone, dock: true },
  { href: "/office/guests", label: "Guests", Icon: MessageSquareHeart },
  { href: "/office/life", label: "Life", Icon: BookOpen },
  { href: "/office/site", label: "Site", Icon: BarChart3 },
  { href: "/office/settings", label: "Settings", Icon: Settings },
];

const KIND_HREF: Record<Kind, string> = {
  project: "/office/projects?tab=projects",
  task: "/office/projects?tab=tasks",
  ship: "/office/projects?tab=shipped",
  lead: "/office/leads",
  outreach: "/office/outreach?tab=tracker",
  agency: "/office/outreach?tab=agencies",
  template: "/office/outreach?tab=templates",
  book: "/office/life?tab=reading",
  workout: "/office/life?tab=workout",
  study: "/office/life?tab=study",
  grad: "/office/life?tab=grad",
  note: "/office/life?tab=notes",
};

/** Where a kind lives; with an id, the board opens that card. */
export const kindHref = (kind: Kind, id?: number) => (id ? `${KIND_HREF[kind]}${KIND_HREF[kind].includes("?") ? "&" : "?"}open=${id}` : KIND_HREF[kind]);
