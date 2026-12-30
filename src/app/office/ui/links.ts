import { BarChart3, Bell, BookOpen, Dumbbell, FolderKanban, GraduationCap, House, LayoutDashboard, Library, ListTodo, Megaphone, MessageSquareHeart, NotebookPen, Rocket, Settings, UserRoundPlus, UsersRound, type LucideIcon } from "lucide-react";
import type { Kind } from "@/lib/office/kinds";

export interface Section {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** which number from the layout sits beside it */
  count?: string;
}
export interface Area {
  id: string;
  label: string;
  Icon: LucideIcon;
  /** in the phone bar; the rest sit behind More */
  dock?: boolean;
  /** sits at the foot of the rail */
  foot?: boolean;
  pages: Section[];
}

/** The one list behind the rail, the side menu, the phone bar and search. */
export const AREAS: Area[] = [
  { id: "desk", label: "Desk", Icon: LayoutDashboard, dock: true, pages: [{ href: "/office", label: "Desk", Icon: LayoutDashboard }] },
  {
    id: "work",
    label: "Work",
    Icon: FolderKanban,
    dock: true,
    pages: [
      { href: "/office/projects", label: "Projects", Icon: FolderKanban, count: "project" },
      { href: "/office/projects?tab=tasks", label: "Tasks", Icon: ListTodo, count: "task" },
      { href: "/office/projects?tab=shipped", label: "Shipped", Icon: Rocket, count: "ship" },
    ],
  },
  {
    id: "clients",
    label: "Clients",
    Icon: UsersRound,
    dock: true,
    pages: [
      { href: "/office/leads", label: "Leads", Icon: UserRoundPlus, count: "lead" },
      { href: "/office/outreach", label: "Outreach", Icon: Megaphone, count: "outreach" },
    ],
  },
  { id: "homes", label: "Homes", Icon: House, dock: true, pages: [{ href: "/office/homes", label: "Homes", Icon: House }] },
  { id: "alerts", label: "Alerts", Icon: Bell, dock: true, pages: [{ href: "/office/alerts", label: "Alerts", Icon: Bell, count: "alerts" }] },
  {
    id: "site",
    label: "Site",
    Icon: BarChart3,
    pages: [
      { href: "/office/site", label: "Visits", Icon: BarChart3 },
      { href: "/office/guests", label: "Guests", Icon: MessageSquareHeart, count: "guests" },
    ],
  },
  {
    id: "life",
    label: "Life",
    Icon: BookOpen,
    pages: [
      { href: "/office/life", label: "Reading", Icon: Library, count: "book" },
      { href: "/office/life?tab=study", label: "Study", Icon: BookOpen, count: "study" },
      { href: "/office/life?tab=workout", label: "Workout", Icon: Dumbbell },
      { href: "/office/life?tab=grad", label: "Grad school", Icon: GraduationCap, count: "grad" },
      { href: "/office/life?tab=notes", label: "Notes", Icon: NotebookPen, count: "note" },
    ],
  },
  { id: "settings", label: "Settings", Icon: Settings, foot: true, pages: [{ href: "/office/settings", label: "Settings", Icon: Settings }] },
];

export const SECTIONS: Section[] = AREAS.flatMap((a) => a.pages);

/** The page being looked at: the address, and its tab where one address holds several. */
export function whereAmI(path: string, tab: string | null) {
  const near = SECTIONS.filter((s) => {
    const p = s.href.split("?")[0];
    return p === "/office" ? path === p : path === p || path.startsWith(`${p}/`);
  });
  const page = near.find((s) => tab && s.href.endsWith(`tab=${tab}`)) ?? near.find((s) => !s.href.includes("?")) ?? null;
  return { page, area: AREAS.find((a) => page && a.pages.includes(page)) ?? null };
}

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
