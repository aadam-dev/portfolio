import "server-only";
import { eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { homeLinks, type HomeLink } from "@/db/schema";
import { signedHeaders } from "./signed";

/**
 * Client house tours live in their own app (homes.aadambuilds.dev), which owns
 * the files, codes, openings and comments. The Office asks it for changes over
 * signed requests; the secret never reaches a browser.
 */
export type HomeStatus = "live" | "off" | "expired";
export interface Home {
  slug: string;
  name: string;
  link: string;
  status: HomeStatus;
  expiresAt: string | null;
  codeAt: string | null;
  views: number;
  opened: number;
  lastOpened: string | null;
  /** Another app that opens the house without a code. */
  door?: { name: string; on: boolean } | null;
}
export type HomeRow = Home & { comments: string[] };
export type HomeComment = { id: string; at: string; room: string; name: string; text: string };
export type HomeDetail = Home & { openings: string[]; comments: HomeComment[] };
export type PlanFile = { slot: "plan" | "place" | "style"; name: string; type: string; size: number; flags: string[]; /** Never arrived in full. */ missing?: boolean };
export type Plan = { id: string; at: string; name: string; contact: string; where: string; note: string; status: "new" | "seen"; /** The upload stopped part way. */ unfinished?: boolean; files: PlanFile[] };
export type Result<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

const base = () => (process.env.HOMES_URL ?? "https://homes.aadambuilds.dev").replace(/\/$/, "");
export const homesConfigured = () => (process.env.HOMES_ADMIN_SECRET ?? "").length >= 32;

async function ask(method: "GET" | "POST", path: string, body?: unknown, ms = 8000): Promise<Result<Response>> {
  const text = body === undefined ? "" : JSON.stringify(body);
  const headers = signedHeaders(method, path, text);
  if (!headers) return { ok: false, status: 0, error: "Homes isn't connected yet. HOMES_ADMIN_SECRET is missing." };
  try {
    const res = await fetch(base() + path, { method, headers: { ...headers, ...(text ? { "Content-Type": "application/json" } : {}) }, body: text || undefined, cache: "no-store", signal: AbortSignal.timeout(ms) });
    if (res.ok) return { ok: true, data: res };
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, status: res.status, error: res.status === 401 ? "The homes app didn't accept the request. The two secrets may not match." : (j.error ?? "The homes app had a problem.") };
  } catch {
    return { ok: false, status: 0, error: "The homes app didn't answer. Client links aren't affected. Try again in a minute." };
  }
}
async function json<T>(r: Promise<Result<Response>>): Promise<Result<T>> {
  const v = await r;
  return v.ok ? { ok: true, data: (await v.data.json()) as T } : v;
}

export const SLUG = /^[a-z0-9-]{1,80}$/;
export const PLAN_ID = /^\d{4}-\d{2}-\d{2}-[0-9a-f]{12}$/;
export const listHomes = (ms?: number) => json<{ homes: HomeRow[] }>(ask("GET", "/api/admin/homes", undefined, ms));
export const getHome = (slug: string) => json<HomeDetail>(ask("GET", `/api/admin/homes/${slug}`));
export const changeHome = (slug: string, change: { do: "code"; code?: string } | { do: "expiry"; date: string | null } | { do: "open" } | { do: "close" } | { do: "door"; on: boolean }) => json<Home & { code?: string }>(ask("POST", `/api/admin/homes/${slug}`, change));
export const listPlans = (ms?: number) => json<{ plans: Plan[] }>(ask("GET", "/api/admin/plans", undefined, ms));
export const getPlan = (id: string) => json<Plan>(ask("GET", `/api/admin/plans/${id}`));
export const changePlan = (id: string, what: "seen" | "delete") => json<{ ok: true }>(ask("POST", `/api/admin/plans/${id}`, { do: what }));
export const planFile = (id: string, n: number) => ask("GET", `/api/admin/plans/${id}/files/${n}`, undefined, 30_000);

/* ---------------------------------------------------------- the Office's own record */

export const links = async (store: Db) => new Map((await store.select().from(homeLinks)).map((l) => [l.slug, l]));
export async function linkOf(store: Db, slug: string): Promise<HomeLink | null> {
  return (await store.select().from(homeLinks).where(eq(homeLinks.slug, slug)).limit(1))[0] ?? null;
}
export async function saveLink(store: Db, slug: string, set: Partial<Pick<HomeLink, "leadId" | "fee" | "renews" | "commentsReadAt">>, note?: string) {
  const line = note ? [{ at: new Date().toISOString(), text: note }] : [];
  await store
    .insert(homeLinks)
    .values({ slug, ...set, log: line })
    .onConflictDoUpdate({
      target: homeLinks.slug,
      // newest first, the last 100 kept
      set: { ...set, updatedAt: sql`now()`, log: sql`(select coalesce(jsonb_agg(e order by i), '[]'::jsonb) from jsonb_array_elements(${JSON.stringify(line)}::jsonb || ${homeLinks.log}) with ordinality as t(e, i) where i <= 100)` },
    });
}

export const unread = (comments: string[], link?: HomeLink | null) => comments.filter((at) => !link?.commentsReadAt || new Date(at) > link.commentsReadAt).length;
/** Whole days until a date; negative once it has passed. */
export const daysTo = (iso: string, now = Date.now()) => Math.floor((Date.parse(iso) - now) / 864e5);
export const SOON = 14;

/** What the desk shows. Short wait, so a slow homes app must not hold up the desk. */
export async function homesForDesk(store: Db) {
  if (!homesConfigured()) return null;
  const [h, p, l] = await Promise.all([listHomes(5000), listPlans(5000), links(store).catch(() => new Map<string, HomeLink>())]);
  if (!h.ok) return { error: h.error, homes: [], plans: [] };
  return {
    error: null,
    homes: h.data.homes.map((x) => {
      const link = l.get(x.slug);
      return { slug: x.slug, name: x.name, status: x.status, lastOpened: x.lastOpened, unread: unread(x.comments, link), endsIn: x.status === "live" && x.expiresAt ? daysTo(x.expiresAt) : null, renewsIn: link?.renews ? daysTo(`${link.renews}T23:59:59Z`) : null };
    }),
    plans: p.ok ? p.data.plans.filter((x) => x.status === "new").map((x) => ({ id: x.id, name: x.name })) : [],
  };
}
export type HomesDesk = Awaited<ReturnType<typeof homesForDesk>>;
