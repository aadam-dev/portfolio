import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed requests between the homes app and the back office. The signature covers the method,
 * path, time and body, and is only good for five minutes. The same file lives in both projects.
 */
const WINDOW = 5 * 60_000;

function secret() {
  const s = process.env.HOMES_ADMIN_SECRET;
  return s && s.length >= 32 ? s : null;
}
const mac = (key: string, method: string, path: string, time: string, body: string) =>
  createHmac("sha256", key)
    .update([method.toUpperCase(), path, time, createHash("sha256").update(body).digest("hex")].join("\n"))
    .digest("hex");

/** Headers for a request, or null when the secret isn't set. `path` includes the query. */
export function signedHeaders(method: string, path: string, body = "", now = Date.now()): Record<string, string> | null {
  const key = secret();
  return !key ? null : { "x-homes-time": String(now), "x-homes-signature": mac(key, method, path, String(now), body) };
}

export function isSigned(headers: Headers, method: string, path: string, body = "", now = Date.now()) {
  const key = secret();
  const time = headers.get("x-homes-time") ?? "";
  const given = headers.get("x-homes-signature") ?? "";
  if (!key || !/^\d{13}$/.test(time) || !/^[0-9a-f]{64}$/.test(given) || Math.abs(now - Number(time)) > WINDOW) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(mac(key, method, path, time, body), "hex"));
}
