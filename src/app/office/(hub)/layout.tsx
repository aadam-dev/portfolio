import { redirect } from "next/navigation";
import { gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { signedIn } from "@/lib/office/auth";
import { OwnerMark } from "../TelegramPanel";
import Command from "../ui/Command";
import Nav from "../ui/Nav";
import { Toaster } from "../ui/Toast";
import Transition from "../ui/Transition";

export const dynamic = "force-dynamic";

const fiveMinutesAgo = () => new Date(Date.now() - 5 * 60e3);

/** The Office: one shell for every section, signed in or sent to the code pad. */
export default async function HubLayout({ children }: { children: React.ReactNode }) {
  if (!(await signedIn())) redirect("/office/login");
  const store = await db();
  const live = store
    ? ((await store.select({ n: sql<number>`count(*)::int` }).from(sessions).where(gte(sessions.lastSeen, fiveMinutesAgo())).catch(() => [{ n: 0 }]))[0]?.n ?? 0)
    : 0;
  return (
    <div className="office theme-fixed min-h-[100dvh] bg-[var(--background)] text-[var(--foreground)]">
      <OwnerMark />
      <a href="#office-main" className="sr-only focus:not-sr-only focus:fixed focus:left-20 focus:top-3 focus:z-[90] focus:rounded-lg focus:bg-[var(--foreground)] focus:px-3 focus:py-2 focus:text-[13px] focus:text-[var(--background)]">
        Skip to content
      </a>
      <Nav live={live} />
      <main id="office-main" className="min-w-0 md:pl-16 min-[1800px]:pl-52">
        <Transition>{children}</Transition>
      </main>
      <Command />
      <Toaster />
      <div id="office-portal" />
    </div>
  );
}
