/**
 * "Don't count me": opening the Office, or /?scout-ignore=1 once, leaves this browser out here, on
 * every subdomain and in the Scout tracker. A cookie from /api/ignore covers the subdomains
 * (their src/lib/visit.ts reads it); the localStorage key works at once and if cookies are refused.
 */
export const IGNORE_KEY = "scout-ignore";
const OLD_KEY = "visit-owner"; // set by earlier builds when signing in to /office

export function isIgnored() {
  try {
    if (document.cookie.split("; ").includes(`${IGNORE_KEY}=1`)) return true;
    return localStorage.getItem(IGNORE_KEY) === "1" || localStorage.getItem(OLD_KEY) === "1";
  } catch {
    return false;
  }
}

export function setIgnored(on: boolean) {
  try {
    if (on) localStorage.setItem(IGNORE_KEY, "1");
    else {
      localStorage.removeItem(IGNORE_KEY);
      localStorage.removeItem(OLD_KEY);
    }
  } catch {}
  void fetch("/api/ignore", { method: "POST", body: JSON.stringify({ on }), keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
}
