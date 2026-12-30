/**
 * The sites whose visits land in this database. Each subdomain sends its
 * beacons straight to /api/track; which site a beacon belongs to is read from
 * the browser's Origin header, never from what the page says.
 */
export type Site = "main" | "homes" | "scos";
export const SITES: Record<Site, { host: string; dev?: string }> = {
  main: { host: "aadambuilds.dev" },
  homes: { host: "homes.aadambuilds.dev", dev: "http://localhost:3300" },
  scos: { host: "scos.aadambuilds.dev", dev: "http://localhost:3000" },
};
const SUBDOMAINS = ["homes", "scos"] as const;

/** Which site sent this, or null when it is not one of ours. */
export function siteOf(origin: string | null, self: string, local = false): Site | null {
  if (!origin || origin === self) return "main"; // this site, on whatever address it is running
  for (const s of SUBDOMAINS) if (origin === `https://${SITES[s].host}` || (local && origin === SITES[s].dev)) return s;
  return null;
}

/** Long or number-heavy parts are ids or keys, not page names. */
const ID = /^(?:[0-9a-f]{8}-[0-9a-f-]{27,}|[0-9a-f]{16,}|\d+|(?=.*\d)[\w-]{20,})$/i;

/**
 * The page path that may be stored, or null to store nothing. Some addresses
 * on the subdomains are secrets (a private house, a judge's link, a signing
 * link), so they are cut here as well as in the browser.
 */
export function cleanPath(site: Site, path: string | undefined): string | null {
  const p = path?.split(/[?#]/)[0].slice(0, 300);
  if (!p?.startsWith("/")) return null;
  if (site === "main") return p;
  if (site === "homes") return p === "/" || p === "/library" ? p : null;
  const parts = p.split("/").filter(Boolean);
  if (["judge", "sign", "verify"].includes(parts[0])) return `/${parts[0]}`;
  return `/${parts.map((x) => (ID.test(x) ? ":id" : x)).join("/")}`;
}

/** What the Office can look at: one site, one page of it, or everything. */
export type Scope = "all" | "main" | "homes" | "library" | "scos";
export const SCOPES: { id: Scope; label: string; about: string }[] = [
  { id: "all", label: "All sites", about: "Who is visiting aadambuilds.dev and its subdomains, and what they did there." },
  { id: "main", label: "aadambuilds.dev", about: "Who is visiting aadambuilds.dev, where they came from, and what they wrote." },
  { id: "homes", label: "homes", about: "Who is visiting homes.aadambuilds.dev, the library included. Private houses are not counted here; their openings are under Homes." },
  { id: "library", label: "homes/library", about: "Who opened homes.aadambuilds.dev/library, and what they changed in the room." },
  { id: "scos", label: "scos", about: "Who is visiting scos.aadambuilds.dev, and what they tried. Private links and record numbers are left out." },
];
export const scopeOf = (s?: string) => SCOPES.find((x) => x.id === s) ?? SCOPES[1];
