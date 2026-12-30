import { after } from "next/server";
import { db } from "@/db";
import { signedIn } from "@/lib/office/auth";
import { catchUp } from "@/lib/office/catchup";
import { unread } from "@/lib/office/notify";

export const dynamic = "force-dynamic";

/** How many notifications are unread, for an open Office to keep up. */
export async function GET() {
  if (!(await signedIn())) return Response.json({ error: "Signed out" }, { status: 401 });
  const store = await db();
  if (store) after(() => catchUp(store).catch((e) => console.error("catch-up failed", e)));
  return Response.json({ n: store ? await unread(store) : 0 }, { headers: { "Cache-Control": "no-store" } });
}
