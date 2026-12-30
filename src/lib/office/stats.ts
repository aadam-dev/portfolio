import "server-only";
import { and, desc, eq, gte, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { events, messages, sessions } from "@/db/schema";

const since = (hours: number) => new Date(Date.now() - hours * 3600e3);

/** The numbers the digest and the back office share, for aadambuilds.dev itself. */
export async function stats(db: Db, hours: number) {
  const from = since(hours);
  const [totals] = await db
    .select({
      sessions: sql<number>`count(*)::int`,
      visitors: sql<number>`count(distinct ${sessions.visitorId})::int`,
      seconds: sql<number>`coalesce(avg(${sessions.seconds}), 0)::float`,
      returning: sql<number>`count(*) filter (where ${sessions.returning})::int`,
    })
    .from(sessions)
    .where(and(eq(sessions.site, "main"), gte(sessions.startedAt, from)));
  const group = async (col: typeof sessions.country | typeof sessions.device | typeof sessions.referrer | typeof sessions.city) =>
    db
      .select({ key: col, n: sql<number>`count(*)::int` })
      .from(sessions)
      .where(and(eq(sessions.site, "main"), gte(sessions.startedAt, from)))
      .groupBy(col)
      .orderBy(desc(sql`count(*)`))
      .limit(8);
  const [countries, devices, referrers, cities] = await Promise.all([group(sessions.country), group(sessions.device), group(sessions.referrer), group(sessions.city)]);
  const pages = await db
    .select({ key: events.path, n: sql<number>`count(*)::int` })
    .from(events)
    .innerJoin(sessions, and(eq(sessions.id, events.sessionId), eq(sessions.site, "main")))
    .where(and(gte(events.at, from), eq(events.type, "view")))
    .groupBy(events.path)
    .orderBy(desc(sql`count(*)`))
    .limit(10);
  const played = await db
    .select({ key: events.name, n: sql<number>`count(*)::int` })
    .from(events)
    .innerJoin(sessions, and(eq(sessions.id, events.sessionId), eq(sessions.site, "main")))
    .where(and(gte(events.at, from), eq(events.type, "kit")))
    .groupBy(events.name)
    .orderBy(desc(sql`count(*)`))
    .limit(10);
  const inbox = await db.select().from(messages).where(gte(messages.at, from)).orderBy(desc(messages.at)).limit(20);
  return { totals, countries, devices, referrers, cities, pages, played, inbox };
}

export async function perDay(db: Db, days: number) {
  return db
    .select({ day: sql<string>`to_char(date_trunc('day', ${sessions.startedAt} at time zone 'UTC'), 'YYYY-MM-DD')`, n: sql<number>`count(*)::int` })
    .from(sessions)
    .where(and(eq(sessions.site, "main"), gte(sessions.startedAt, since(days * 24))))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
}

/** The subdomains over the same hours: how many came, and what they did most. */
export async function subdomains(db: Db, hours: number) {
  const from = since(hours);
  const visits = await db
    .select({ site: sessions.site, visits: sql<number>`count(*)::int`, visitors: sql<number>`count(distinct ${sessions.visitorId})::int` })
    .from(sessions)
    .where(and(ne(sessions.site, "main"), gte(sessions.startedAt, from)))
    .groupBy(sessions.site)
    .orderBy(desc(sql`count(*)`));
  const did = await db
    .select({ site: sessions.site, key: events.name, n: sql<number>`count(*)::int` })
    .from(events)
    .innerJoin(sessions, eq(sessions.id, events.sessionId))
    .where(and(ne(sessions.site, "main"), eq(events.type, "kit"), gte(events.at, from)))
    .groupBy(sessions.site, events.name)
    .orderBy(desc(sql`count(*)`));
  return visits.map((v) => ({ ...v, did: did.filter((d) => d.site === v.site).slice(0, 3) }));
}
