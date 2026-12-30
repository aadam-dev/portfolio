import { NextResponse } from "next/server";
import { IGNORE_KEY } from "@/lib/ignore";

export const runtime = "nodejs";

const HOME = "aadambuilds.dev";

/**
 * "Don't count this browser", on every subdomain at once. Set here and not in the page, because Safari
 * drops storage and cookies written by a page after a week. It holds a 1 and nothing about anyone.
 */
export async function POST(request: Request) {
  const { on } = (await request.json().catch(() => ({}))) as { on?: unknown };
  if (typeof on !== "boolean") return new NextResponse(null, { status: 400 });
  const hostname = (request.headers.get("host") ?? "").split(":")[0];
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(IGNORE_KEY, on ? "1" : "", {
    path: "/",
    maxAge: on ? 400 * 86400 : 0, // the longest a browser keeps one
    sameSite: "lax",
    secure: !!process.env.VERCEL,
    domain: hostname === HOME || hostname.endsWith(`.${HOME}`) ? HOME : undefined,
  });
  return res;
}
