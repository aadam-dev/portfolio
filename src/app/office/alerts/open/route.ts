import { redirect } from "next/navigation";
import { db } from "@/db";
import { signedIn } from "@/lib/office/auth";
import { readOne } from "@/lib/office/notify";

/** Where a tapped notification lands: read, then on to what it is about. */
export async function GET(req: Request) {
  if (!(await signedIn())) redirect("/office/login");
  const id = Number(new URL(req.url).searchParams.get("id"));
  const store = await db();
  const href = store && Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? await readOne(store, id) : null;
  redirect(href ?? "/office/alerts");
}
