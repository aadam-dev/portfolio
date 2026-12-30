import { frame, line, esc, send } from "@/lib/office/telegram";
import { commentTag, planNotice } from "@/lib/office/catchup";
import { notify } from "@/lib/office/notify";
import { isSigned } from "@/lib/office/signed";
import { PLAN_ID, SLUG } from "@/lib/office/homes";

export const runtime = "nodejs";

const OFFICE = "https://aadambuilds.dev/office/homes";
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** News from the homes app: a plan sent, a house first opened, a comment. Signed; sent on to Telegram and the Office's notifications. */
export async function POST(req: Request) {
  const raw = await req.text();
  const url = new URL(req.url);
  if (raw.length > 10_000 || !isSigned(req.headers, "POST", url.pathname + url.search, raw)) return Response.json({ error: "Not allowed" }, { status: 401 });
  let e: Record<string, unknown>;
  try {
    e = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Unreadable" }, { status: 400 });
  }
  const slug = SLUG.test(str(e.slug, 80)) ? str(e.slug, 80) : "";
  const house = str(e.house, 120);
  let r;
  let saved;
  if (e.kind === "opened" && slug)
    [r, saved] = await Promise.all([
      send(frame("homes", [`<b>${esc(house)}</b> was opened for the first time with its current code.`], "🏠 House opened"), { buttons: [[{ text: "See the house", url: `${OFFICE}/${slug}` }]] }),
      notify({ kind: "homes", site: "homes", title: `${house} was opened`, body: "First time with its current code.", href: `/office/homes/${slug}` }),
    ]);
  else if (e.kind === "comment" && slug)
    [r, saved] = await Promise.all([
      send(frame("homes", [line("House", house), line("Room", str(e.room, 120)), line("From", str(e.name, 60)), "", esc(str(e.text, 1000))], "💬 New comment"), { buttons: [[{ text: "Read it", url: `${OFFICE}/${slug}` }]] }),
      notify({ kind: "homes", site: "homes", title: `${str(e.name, 60) || "Someone"} commented on ${house}`, body: [str(e.room, 120), str(e.text, 1000)].filter(Boolean).join(": "), href: `/office/homes/${slug}`, ...(/^\d{13}-/.test(str(e.id, 40)) ? { tag: commentTag(slug, Number(str(e.id, 13))), once: true } : {}) }),
    ]);
  else if (e.kind === "plan" && PLAN_ID.test(str(e.id, 40)))
    [r, saved] = await Promise.all([
      send(frame("homes", [line("From", str(e.name, 80)), line("Files", String(Number(e.files) || 0))], "📐 New plan to build"), { buttons: [[{ text: "Open the plan", url: `${OFFICE}/plans/${str(e.id, 40)}` }]] }),
      notify(planNotice({ id: str(e.id, 40), name: str(e.name, 80), files: Number(e.files) || 0 })),
    ]);
  else return Response.json({ error: "Unknown event" }, { status: 400 });
  // heard one way or the other
  const ok = r.ok || saved;
  return Response.json({ ok }, { status: ok ? 200 : 502 });
}
