import { redirect } from "next/navigation";
import { gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { items, sessions } from "@/db/schema";
import { pendingGuests } from "@/lib/guests";
import { look } from "@/lib/office/look";
import { pushKey, unread } from "@/lib/office/notify";
import { epoch, signedIn } from "@/lib/office/auth";
import { OwnerMark } from "../TelegramPanel";
import { LiveAlerts } from "../ui/alerts/Live";
import Command from "../ui/Command";
import Nav, { Main } from "../ui/Nav";
import Shell from "../ui/Shell";
import { Toaster } from "../ui/Toast";
import Transition from "../ui/Transition";

export const dynamic = "force-dynamic";

const fiveMinutesAgo = () => new Date(Date.now() - 5 * 60e3);

/** The Office: one shell for every section, signed in or sent to the code pad. */
export default async function HubLayout({ children }: { children: React.ReactNode }) {
  if (!(await signedIn())) redirect("/office/login");
  const store = await db();
  // open work only: what is finished, won or lost doesn't need counting
  const [kinds, guests, alerts, key] = store
    ? await Promise.all([
        store
          .select({ kind: items.kind, n: sql<number>`count(*) filter (where ${items.kind} = 'ship' or ${items.status} not in ('done','won','lost','not-now','admitted','declined'))::int` })
          .from(items)
          .groupBy(items.kind)
          .catch(() => []),
        pendingGuests(store).catch(() => 0),
        unread(store).catch(() => 0),
        pushKey(store).catch(() => null),
      ])
    : [[], 0, 0, null];
  const counts = { ...Object.fromEntries(kinds.map((k) => [k.kind, k.n])), guests, alerts };
  const live = store
    ? ((await store.select({ n: sql<number>`count(*)::int` }).from(sessions).where(gte(sessions.lastSeen, fiveMinutesAgo())).catch(() => [{ n: 0 }]))[0]?.n ?? 0)
    : 0;
  return (
    <Shell start={await look()}>
      <OwnerMark />
      <LiveAlerts unread={alerts} pushKey={key} session={await epoch()} />
      <a href="#office-main" className="sr-only focus:not-sr-only focus:fixed focus:left-20 focus:top-3 focus:z-[90] focus:rounded-lg focus:bg-[var(--foreground)] focus:px-3 focus:py-2 focus:text-[13px] focus:text-[var(--background)]">
        Skip to content
      </a>
      <Nav live={live} counts={counts} />
      <Main counts={counts}>
        <Transition>{children}</Transition>
      </Main>
      <Command />
      <Toaster />
      <div id="office-portal" />
    </Shell>
  );
}
