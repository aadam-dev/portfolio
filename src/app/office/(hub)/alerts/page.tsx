import Link from "next/link";
import { BarChart3, Bell, Eye, House, Lock, Mail, MessageSquareHeart, Sparkles, type LucideIcon } from "lucide-react";
import { db } from "@/db";
import type { NoticeKind } from "@/db/schema";
import { latest, pushKey } from "@/lib/office/notify";
import DeviceAlerts from "../../ui/alerts/DeviceAlerts";
import { Seen } from "../../ui/alerts/Live";
import { Empty, NoDb, Page, PageHead, Panel } from "../../ui/parts";

export const dynamic = "force-dynamic";

const ICON: Record<NoticeKind, LucideIcon> = { visit: Eye, notable: Sparkles, message: Mail, guest: MessageSquareHeart, homes: House, digest: BarChart3, security: Lock };
const zone = "Africa/Accra";
const dayOf = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: zone });
const timeOf = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });

/** Everything that reached you, newest first. Opening the list marks it read; new ones keep their dot until you leave. */
export default async function Alerts() {
  const store = await db();
  if (!store) return <NoDb />;
  const [rows, key] = await Promise.all([latest(store), pushKey(store)]);
  const now = new Date();
  const today = dayOf(now);
  const yesterday = dayOf(new Date(now.getTime() - 864e5));
  const days = new Map<string, typeof rows>();
  for (const r of rows) {
    const d = dayOf(r.at);
    days.set(d, [...(days.get(d) ?? []), r]);
  }
  return (
    <Page narrow>
      <PageHead title="Alerts">Visits, messages, plans and comments as they happen. Kept for 90 days.</PageHead>
      {rows.length > 0 && <Seen ids={rows.map((r) => r.id)} />}
      <DeviceAlerts pushKey={key} offer />
      <div className="space-y-5">
        {!rows.length && <Empty icon={Bell}>Nothing yet. The next visit or message on any of your sites shows up here.</Empty>}
        {[...days].map(([d, list]) => (
          <Panel key={d} title={d === today ? "Today" : d === yesterday ? "Yesterday" : d} flush>
            <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl bg-[var(--surface)] shadow-[var(--o-shadow-1)]">
              {list.map((r) => {
                const Icon = ICON[r.kind] ?? Bell;
                return (
                  <li key={r.id}>
                    <Link href={r.href} className="flex min-h-[60px] items-start gap-3 px-4 py-3.5 hover:bg-[var(--o-hover)]">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-3)]" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[14px] leading-snug [overflow-wrap:anywhere] ${r.readAt ? "text-[var(--ink-2)]" : "font-medium"}`}>{r.title}</span>
                        {r.body && <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--ink-3)] [overflow-wrap:anywhere]">{r.body}</span>}
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-[12px] tabular-nums text-[var(--ink-3)]">
                        {timeOf(r.at)}
                        <span className={`h-2 w-2 rounded-full ${r.readAt ? "" : "bg-[var(--accent)]"}`}>{!r.readAt && <span className="sr-only">New</span>}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>
    </Page>
  );
}
