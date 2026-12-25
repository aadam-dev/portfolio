import { signedIn } from "@/lib/office/auth";
import { PLAN_ID, planFile } from "@/lib/office/homes";

export const runtime = "nodejs";
const TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/** A picture or PDF someone sent with their plan. Only for the signed-in owner. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  if (!(await signedIn()) || !PLAN_ID.test(id) || !/^\d{1,2}$/.test(n)) return new Response("Not found", { status: 404 });
  const r = await planFile(id, Number(n));
  const type = r.ok ? (r.data.headers.get("content-type") ?? "") : "";
  if (!r.ok || !TYPES.includes(type)) return new Response("Not found", { status: 404 });
  return new Response(r.data.body, {
    headers: { "Content-Type": type, "Content-Disposition": r.data.headers.get("content-disposition") ?? "inline", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "private, no-store" },
  });
}
