import { bigint, boolean, customType, date, doublePrecision, index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import type { Site } from "@/lib/office/sites";

/**
 * Keep in step with ./sql.ts, which creates these tables on Supabase.
 *
 * Visitors are identified by the browser's own random id (or, without one, a
 * hash of IP, user agent and day). Sessions carry the IP address, place and
 * device; events record page views and what people did on the site.
 */
export const visitors = pgTable("visitors", {
  id: text("id").primaryKey(), // hash of the browser id, or of ip + ua + day
  firstSeen: timestamp("first_seen", { withTimezone: true }).defaultNow().notNull(),
  lastSeen: timestamp("last_seen", { withTimezone: true }).defaultNow().notNull(),
  visits: integer("visits").default(1).notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // random, from the browser (sessionStorage)
    visitorId: text("visitor_id").notNull(),
    site: text("site").$type<Site>().default("main").notNull(), // see lib/office/sites.ts
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    lastSeen: timestamp("last_seen", { withTimezone: true }).defaultNow().notNull(),
    seconds: integer("seconds").default(0).notNull(),
    pages: integer("pages").default(0).notNull(),
    country: text("country"),
    region: text("region"),
    city: text("city"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    ip: text("ip"),
    device: text("device"), // desktop, mobile, tablet
    browser: text("browser"),
    os: text("os"),
    referrer: text("referrer"),
    utm: jsonb("utm").$type<Record<string, string>>(),
    landing: text("landing"),
    returning: boolean("returning").default(false).notNull(),
    alerted: boolean("alerted").default(false).notNull(),
    /** The Telegram "new visit" message, so the notable alert can reply under it. */
    tgMsgId: bigint("tg_msg_id", { mode: "number" }),
  },
  (t) => [index("sessions_started_idx").on(t.startedAt), index("sessions_site_idx").on(t.site, t.startedAt)],
);

export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
    type: text("type").notNull(), // pageview | kit
    path: text("path"),
    name: text("name"), // e.g. pos.sale.completed
    detail: text("detail"),
  },
  (t) => [index("events_session_idx").on(t.sessionId), index("events_at_idx").on(t.at)],
);

export const messages = pgTable(
  "messages",
  {
    id: serial("id").primaryKey(),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
    kind: text("kind").notNull(), // contact | build | hire
    name: text("name").notNull(),
    contact: text("contact").notNull(),
    budget: text("budget"),
    body: text("body").notNull(),
    brief: text("brief"),
    sessionId: text("session_id"),
    status: text("status").default("new").notNull(), // new | replied | archived
    notified: boolean("notified").default(false).notNull(),
  },
  (t) => [index("messages_at_idx").on(t.at)],
);

/** Small key/value store, e.g. the Telegram chat picked in /office. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Everything planned in the Office: one table, told apart by kind; per-kind fields live in data. */
export const items = pgTable(
  "items",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    status: text("status").default("").notNull(),
    priority: integer("priority").default(0).notNull(),
    due: date("due", { mode: "string" }),
    projectId: integer("project_id"),
    data: jsonb("data").$type<Record<string, unknown>>().default({}).notNull(),
    sort: doublePrecision("sort").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("items_kind_idx").on(t.kind, t.status), index("items_due_idx").on(t.due)],
);

/** A dated line in an item's history: touches, stage moves, notes. */
export const itemEvents = pgTable(
  "item_events",
  {
    id: serial("id").primaryKey(),
    itemId: integer("item_id").notNull(),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
    text: text("text").notNull(),
  },
  (t) => [index("item_events_item_idx").on(t.itemId, t.at)],
);

/** Office sign-in attempts, for the lockout. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    ip: text("ip"),
    at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
    ok: boolean("ok").default(false).notNull(),
  },
  (t) => [index("login_attempts_at_idx").on(t.at)],
);

export type Item = typeof items.$inferSelect;
export type ItemEvent = typeof itemEvents.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Message = typeof messages.$inferSelect;

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

/** Visitors' notes and selfies; public only after approval in the Office. */
export const guestPosts = pgTable(
  "guest_posts",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(),
    name: text("name").default("").notNull(),
    body: text("body").default("").notNull(),
    rating: integer("rating"),
    image: bytea("image"),
    mime: text("mime"),
    status: text("status").default("pending").notNull(),
    ip: text("ip"),
    sessionId: text("session_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("guest_posts_status_idx").on(t.kind, t.status, t.createdAt)],
);
export type GuestPost = typeof guestPosts.$inferSelect;

/** What the Office knows about a client house: who it is for, the fee, and what was changed. */
export const homeLinks = pgTable("home_links", {
  slug: text("slug").primaryKey(),
  leadId: integer("lead_id"),
  fee: text("fee").default("").notNull(),
  renews: date("renews", { mode: "string" }),
  commentsReadAt: timestamp("comments_read_at", { withTimezone: true }),
  log: jsonb("log").$type<{ at: string; text: string }[]>().default([]).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
export type HomeLink = typeof homeLinks.$inferSelect;

/** The Office's notifications. A tag names what it is about: news about the same thing replaces the old line. */
export const notices = pgTable("notices", {
  id: serial("id").primaryKey(),
  at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
  kind: text("kind").$type<NoticeKind>().notNull(),
  site: text("site").$type<Site>().default("main").notNull(),
  title: text("title").notNull(),
  body: text("body").default("").notNull(),
  href: text("href").default("/office").notNull(),
  tag: text("tag").unique(),
  readAt: timestamp("read_at", { withTimezone: true }),
});
export type NoticeKind = "visit" | "notable" | "message" | "guest" | "homes" | "digest" | "security";

/** Phones and computers with notifications on. The epoch is the sign-in code's: a new code cuts off older devices. */
export const pushDevices = pgTable("push_devices", {
  id: serial("id").primaryKey(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  epoch: text("epoch").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
