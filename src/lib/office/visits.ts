import "server-only";
import { createHash } from "node:crypto";
import { and, asc, eq, sql } from "drizzle-orm";
import UAParser from "ua-parser-js";
import type { Db } from "@/db";
import { events, sessions, visitors, type Session } from "@/db/schema";
import { SITES, type Site } from "./sites";
import { notify } from "./notify";
import { esc, frame, line, send, telegramReady, VISIT_CAP, visitLinesLastHour } from "./telegram";

const salt = () => process.env.TRACK_SALT ?? process.env.SESSION_SECRET ?? "aadam";

/**
 * A visitor id: the browser's own random id when it keeps one, otherwise
 * IP + user agent + day, hashed into a short stable key. The IP itself is
 * stored on the session.
 */
export function visitorId(o: { vid?: string; ip?: string; ua: string; site?: Site }) {
  const day = new Date().toISOString().slice(0, 10);
  const basis = o.vid ? `vid:${o.vid}` : `ip:${o.ip ?? ""}|${o.ua}|${day}${o.site && o.site !== "main" ? `|${o.site}` : ""}`;
  return createHash("sha256").update(`${salt()}|${basis}`).digest("base64url").slice(0, 32);
}

export function parseUa(ua: string) {
  const r = new UAParser(ua).getResult();
  const type = r.device.type === "mobile" ? "mobile" : r.device.type === "tablet" ? "tablet" : "desktop";
  return {
    device: type,
    browser: [r.browser.name, r.browser.major].filter(Boolean).join(" ") || null,
    os: [r.os.name, r.os.version].filter(Boolean).join(" ") || null,
  };
}

/** Kit events that count as "played with the site". */
const PLAYED = /^(court\.ball|kit\.car|kit\.rockmotion|finance\.|pos\.sale|laundry\.|atelier\.|ledger\.|class\.|build\.ticket)/;

const LABELS: [RegExp, string][] = [
  [/^pos\.sale\.completed/, "Rang up a sale"],
  [/^finance\.shock\.applied/, "Stressed the model"],
  [/^finance\.model\.exported/, "Exported the model"],
  [/^build\.ticket\.printed/, "Printed a brief"],
  [/^build\.ticket\.sent/, "Sent a brief"],
  [/^build\.item\./, "Built a project plan"],
  [/^court\.ball/, "Bounced the ball"],
  [/^court\.shot/, "Took a shot"],
  [/^kit\.rockmotion\.vin/, "Checked a VIN"],
  [/^kit\.rockmotion\.inspect/, "Inspected the car"],
  [/^kit\.rockmotion\.damage/, "Marked damage on the car"],
  [/^kit\.rockmotion\.route/, "Planned a shipment"],
  [/^kit\.rockmotion\.cost/, "Costed a landed car"],
  [/^kit\.rockmotion\./, "Used the Rockmotion lab"],
  [/^kit\.car\.race/, "Raced the car"],
  [/^kit\.car\./, "Took the car apart"],
  [/^ledger\./, "Counted stock"],
  [/^laundry\./, "Ran a laundry ticket"],
  [/^atelier\./, "Shopped a storefront"],
  [/^class\./, "Checked an exam pathway"],
  // homes.aadambuilds.dev
  [/^homes\.reached/, "Scrolled to"],
  [/^homes\.turned/, "Turned the house"],
  [/^homes\.changed/, "Changed the house"],
  [/^homes\.sun/, "Moved the sun"],
  [/^homes\.room/, "Looked in a room"],
  [/^homes\.unlocked/, "Opened the sample tour"],
  [/^homes\.send/, "Pressed Send your plan"],
  [/^homes\.plan\.added/, "Added a picture"],
  [/^homes\.plan\.stuck/, "Got stuck sending a plan"],
  [/^homes\.plan\.sent/, "Sent a plan"],
  // homes.aadambuilds.dev/library
  [/^library\.arrived/, "Opened someone's version"],
  [/^library\.idea/, "Looked at an idea"],
  [/^library\.removed/, "Took an idea out"],
  [/^library\.changed/, "Changed the room"],
  [/^library\.view/, "Changed the view"],
  [/^library\.compared/, "Compared versions"],
  [/^library\.surprise/, "Pressed Surprise me"],
  [/^library\.reset/, "Started again"],
  [/^library\.shared/, "Shared their version"],
  // scos.aadambuilds.dev
  [/^scos\.film/, "Played a video"],
  [/^scos\.role/, "Picked a role"],
  [/^scos\.exercise\.started/, "Started an exercise"],
  [/^scos\.exercise\.finished/, "Finished an exercise"],
  [/^scos\.question/, "Opened a question"],
  [/^scos\.persona/, "Pressed a demo person"],
  [/^scos\.signin/, "Pressed sign in"],
  [/^scos\.install/, "Pressed install"],
  [/^scos\.contact/, "Pressed contact"],
];

/** Plain words for a kit event name. */
export function eventLabel(name: string | null) {
  if (!name) return "Unknown";
  return LABELS.find(([r]) => r.test(name))?.[1] ?? name;
}

export function flagEmoji(cc?: string | null) {
  if (!cc || cc.length !== 2) return "";
  return String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

export function place(s: Pick<Session, "city" | "region" | "country">) {
  const country = s.country ? (new Intl.DisplayNames(["en"], { type: "region" }).of(s.country) ?? s.country) : "";
  return [s.city ? decodeURIComponent(s.city) : "", country].filter(Boolean).join(", ") || "Unknown place";
}

export async function sessionStory(db: Db, sid: string) {
  const [s] = await db.select().from(sessions).where(eq(sessions.id, sid)).limit(1);
  if (!s) return null;
  const ev = await db.select().from(events).where(eq(events.sessionId, sid)).orderBy(asc(events.at)).limit(200);
  const pages = [...new Set(ev.filter((e) => e.type === "view").map((e) => e.path ?? ""))].filter(Boolean);
  const did = ev.filter((e) => e.type === "kit").map((e) => `${eventLabel(e.name)}${e.detail ? ` (${e.detail})` : ""}`);
  const raw = ev.filter((e) => e.type === "kit").map((e) => e.name ?? "");
  return { s, pages, did, raw };
}

/** On a subdomain: the things worth hearing about at once. A sent plan has its own alert already. */
const KEEN = /^(library\.shared|homes\.unlocked|scos\.(exercise\.finished|persona|contact))/;

/** Why a session deserves an instant alert, or null if it does not. */
export function notable(s: Session, story: { pages: string[]; did: string[]; raw: string[] }) {
  const why: string[] = [];
  if (s.site !== "main") {
    // Members come back to SCOS and stay for its work, so there only what they did counts.
    if (s.site !== "scos" && s.returning) why.push("came back");
    if (s.site !== "scos" && s.seconds >= 60) why.push(`stayed ${Math.round(s.seconds)}s`);
    for (const l of new Set(story.raw.filter((d) => KEEN.test(d)).map(eventLabel))) why.push(l[0].toLowerCase() + l.slice(1));
    return why.length ? why : null;
  }
  if (s.returning) why.push("came back");
  if (s.seconds >= 60) why.push(`stayed ${Math.round(s.seconds)}s`);
  const cases = story.pages.filter((p) => p.startsWith("/work/"));
  if (cases.length) why.push(`opened ${cases.length === 1 ? "a case study" : `${cases.length} case studies`}`);
  const played = story.raw.filter((d) => PLAYED.test(d));
  if (played.length) why.push("played with the desk or the Lab");
  return why.length ? why : null;
}

export function sessionRows(s: Session, story: { pages: string[]; did: string[] }): [string, string][] {
  return [
    ["Site", s.site === "main" ? "" : SITES[s.site].host],
    ["Where", `${flagEmoji(s.country)} ${place(s)}`.trim()],
    ["Device", [s.device, s.browser, s.os].filter(Boolean).join(", ")],
    ["IP", s.ip ?? ""],
    ["Arrived from", s.referrer || "Direct"],
    ["Campaign", s.utm ? Object.entries(s.utm).map(([k, v]) => `${k}=${v}`).join(", ") : ""],
    ["Landed on", s.landing ?? ""],
    ["Pages", story.pages.join("  ") || "-"],
    ["Time on site", `${Math.round(s.seconds)}s`],
    ["Did", story.did.slice(0, 12).join("; ")],
  ];
}

export interface TrackItem {
  type: "view" | "kit";
  path?: string;
  name?: string;
  detail?: string;
}

export interface TrackInput {
  sid: string;
  vid?: string;
  ref?: string;
  utm?: Record<string, string>;
  seconds?: number;
  items: TrackItem[];
}

/** Store one beacon: create or extend the session, add events, maybe alert. */
export async function record(
  db: Db,
  t: TrackInput,
  ctx: { ip?: string; ua: string; geo: { city?: string; country?: string; countryRegion?: string; latitude?: string; longitude?: string }; origin: string; site: Site },
) {
  const vid = visitorId({ vid: t.vid, ip: ctx.ip, ua: ctx.ua, site: ctx.site });
  const views = t.items.filter((i) => i.type === "view");
  const [existing] = await db.select().from(sessions).where(eq(sessions.id, t.sid)).limit(1);
  if (existing && existing.site !== ctx.site) return { alerted: false }; // one site can't add to another's visits
  let created: Session | undefined;

  if (!existing) {
    const [known] = await db.select({ id: visitors.id }).from(visitors).where(eq(visitors.id, vid)).limit(1);
    const ua = parseUa(ctx.ua);
    const rows = await db
      .insert(sessions)
      .values({
        id: t.sid,
        visitorId: vid,
        site: ctx.site,
        country: ctx.geo.country ?? null,
        region: ctx.geo.countryRegion ?? null,
        city: ctx.geo.city ?? null,
        lat: ctx.geo.latitude ? Number(ctx.geo.latitude) : null,
        lng: ctx.geo.longitude ? Number(ctx.geo.longitude) : null,
        ip: ctx.ip ?? null,
        ...ua,
        referrer: t.ref ? t.ref.slice(0, 300) : null,
        utm: t.utm && Object.keys(t.utm).length ? t.utm : null,
        landing: views[0]?.path ?? null,
        pages: views.length,
        seconds: Math.max(0, Math.min(t.seconds ?? 0, 6 * 3600)),
        returning: !!known,
      })
      .onConflictDoNothing()
      .returning();
    created = rows[0];
    if (created)
      await db
        .insert(visitors)
        .values({ id: vid })
        .onConflictDoUpdate({ target: visitors.id, set: { lastSeen: sql`now()`, visits: sql`${visitors.visits} + 1` } });
  }
  // also when two first beacons raced and the other one made the visit
  if (!created) {
    await db
      .update(sessions)
      .set({
        lastSeen: sql`now()`,
        // the beacon sent on leaving can arrive before the first page view
        landing: sql`coalesce(${sessions.landing}, ${views[0]?.path ?? null})`,
        referrer: sql`coalesce(${sessions.referrer}, ${t.ref ? t.ref.slice(0, 300) : null})`,
        utm: sql`coalesce(${sessions.utm}, ${t.utm && Object.keys(t.utm).length ? JSON.stringify(t.utm) : null}::jsonb)`,
        pages: sql`${sessions.pages} + ${views.length}`,
        seconds: sql`greatest(${sessions.seconds}, ${Math.max(0, Math.min(t.seconds ?? 0, 6 * 3600))})`,
      })
      .where(and(eq(sessions.id, t.sid), eq(sessions.site, ctx.site)));
  }

  if (t.items.length) {
    await db.insert(events).values(
      t.items.slice(0, 50).map((i) => ({
        sessionId: t.sid,
        type: i.type,
        path: i.path?.slice(0, 300) ?? null,
        name: i.name?.slice(0, 80) ?? null,
        detail: i.detail?.slice(0, 200) ?? null,
      })),
    );
  }

  const ready = await telegramReady();

  // a quiet line for every new visit (capped per hour), kept so later updates can reply under it
  let lineId = existing?.tgMsgId ?? null;
  if (created && ready && (await visitLinesLastHour(ctx.site)) < VISIT_CAP) {
    const r = await send(visitLine(created), { silent: true });
    if (r.ok) {
      lineId = r.messageId;
      await db.update(sessions).set({ tgMsgId: r.messageId }).where(eq(sessions.id, t.sid));
    }
  }

  // a notable visit gets one update with sound, once per session
  const story = await sessionStory(db, t.sid);
  const why = story && !story.s.alerted ? notable(story.s, story) : null;
  const claimed = why
    ? await db
        .update(sessions)
        .set({ alerted: true })
        .where(and(eq(sessions.id, t.sid), eq(sessions.alerted, false)))
        .returning({ id: sessions.id })
    : [];
  const about = { site: ctx.site, tag: `visit:${t.sid}`, href: `/office/site?site=${ctx.site}` };
  if (!story || !why || !claimed.length) {
    if (created) await notify({ ...about, kind: "visit", title: `${flagEmoji(created.country)} New visit from ${place(created)}`.trim(), body: visitBody(created) });
    return { alerted: false };
  }
  const telegram = ready && send(
    frame("notable", [`${flagEmoji(story.s.country)} <b>${esc(place(story.s))}</b>: this visit ${esc(why.join(", "))}.`, "", ...sessionRows(story.s, story).map(([k, v]) => line(k, v))], undefined, ctx.site),
    { replyTo: lineId, buttons: [[{ text: "Open the back office", url: ctx.site === "main" ? `${ctx.origin}/office` : `${ctx.origin}/office/site?site=${ctx.site}` }]] },
  );
  // takes the place of this visit's first line, so one visit is one notification
  await Promise.all([telegram, notify({ ...about, kind: "notable", title: `${flagEmoji(story.s.country)} ${place(story.s)}: ${why.join(", ")}`.trim(), body: visitBody(story.s) })]);
  return { alerted: true };
}

/** Where, from where and on what, for a notification. The IP address stays in the Office. */
function visitBody(s: Session) {
  const from = s.referrer ? s.referrer.replace(/^https?:\/\//, "").split("/")[0] : "";
  return [`${SITES[s.site].host}${s.landing && s.landing !== "/" ? s.landing : ""}`, from && `from ${from}`, [s.device, s.browser].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
}

/** The one-glance line for a new visit. */
export function visitLine(s: Session) {
  const from = s.referrer ? s.referrer.replace(/^https?:\/\//, "").split("/")[0] : "Direct";
  return frame("visit", [
    `${flagEmoji(s.country)} <b>${esc(place(s))}</b>${s.returning ? " · came back" : ""}`,
    esc([s.device, s.browser, s.os].filter(Boolean).join(", ")) || null,
    line("From", from + (s.utm?.utm_source ? ` (${s.utm.utm_source}${s.utm.utm_campaign ? `, ${s.utm.utm_campaign}` : ""})` : "")),
    line("Landed on", s.landing ?? "/"),
    line("IP", s.ip),
  ], undefined, s.site);
}
