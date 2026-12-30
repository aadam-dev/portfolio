/**
 * "Don't count me": opening the Office, or /?scout-ignore=1 once, leaves this browser out here, on
 * every subdomain and in the Scout tracker. A cookie from /api/ignore covers the subdomains
 * (their src/lib/visit.ts reads it); the localStorage key works at once and if cookies are refused.
 */
export const IGNORE_KEY = "scout-ignore";
const OLD_KEY = "visit-owner"; // set by earlier builds when signing in to /office
const listeners = new Set<() => void>();

function tell() {
  listeners.forEach((f) => f());
}

/** Fires after this browser's ignore flag changes, including when the cookie catches up. */
export function onIgnoreChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function cookieScope() {
  const host = location.hostname;
  const domain = host === "aadambuilds.dev" || host.endsWith(".aadambuilds.dev") ? "; domain=aadambuilds.dev" : "";
  const secure = location.protocol === "https:" ? "; secure" : "";
  return { domain, secure };
}

/** Same-page cookie write so isIgnored() matches the choice before /api/ignore returns. */
function writeCookie(on: boolean) {
  const { domain, secure } = cookieScope();
  if (on) {
    document.cookie = `${IGNORE_KEY}=1; path=/; max-age=${400 * 86400}; samesite=lax${secure}${domain}`;
    return;
  }
  document.cookie = `${IGNORE_KEY}=; path=/; max-age=0; samesite=lax${secure}`;
  if (domain) document.cookie = `${IGNORE_KEY}=; path=/; max-age=0; samesite=lax${secure}${domain}`;
}

export function isIgnored() {
  try {
    if (document.cookie.split("; ").includes(`${IGNORE_KEY}=1`)) return true;
    return localStorage.getItem(IGNORE_KEY) === "1" || localStorage.getItem(OLD_KEY) === "1";
  } catch {
    return false;
  }
}

export async function setIgnored(on: boolean) {
  try {
    if (on) localStorage.setItem(IGNORE_KEY, "1");
    else {
      localStorage.removeItem(IGNORE_KEY);
      localStorage.removeItem(OLD_KEY);
    }
    writeCookie(on);
  } catch {}
  // stop counting at once; start again only after the server cookie is gone
  if (on) tell();
  try {
    await fetch("/api/ignore", { method: "POST", body: JSON.stringify({ on }), keepalive: true, headers: { "Content-Type": "application/json" } });
  } catch {}
  tell();
}
