"use client";

import { useState, useTransition } from "react";
import { Check, Copy, KeyRound, MessageCircle, Power, Send } from "lucide-react";
import type { HomeComment, HomeStatus } from "@/lib/office/homes";
import { readHomeComments, saveHomeClient, setHomeCode, setHomeDoor, setHomeExpiry, setHomeOpen } from "../../homes-actions";
import { Panel } from "../parts";
import Sheet from "../Sheet";
import { toast } from "../Toast";

const NET = "That didn't go through. Check your connection and try again.";
const wa = (phone: string | null, text: string) => `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;

function CopyButton({ text, label, className = "btn btn-line" }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          window.setTimeout(() => setDone(false), 1600);
        } catch {
          toast("Your browser blocked copying. Select the text and copy it.");
        }
      }}
    >
      {done ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </button>
  );
}

type Ask = "code" | "off" | "door" | null;

export function LinkCard({ slug, name, link, status, ends, codeAt, door, phone }: { slug: string; name: string; link: string; status: HomeStatus; ends: string | null; codeAt: string | null; door: { name: string; on: boolean } | null; phone: string | null }) {
  const [ask, setAsk] = useState<Ask>(null);
  const [own, setOwn] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(ends ?? "");
  const [busy, start] = useTransition();
  const run = (f: () => Promise<{ error: string } | object>, then?: (r: object) => void) =>
    start(async () => {
      setError(null);
      try {
        const r = await f();
        if ("error" in r) return setError(r.error as string);
        then?.(r);
      } catch {
        setError(NET);
      }
    });
  const close = () => {
    setAsk(null);
    setFresh(null);
    setOwn("");
    setError(null);
  };
  const problem = error && (
    <p role="alert" className="text-[13.5px] font-medium text-[var(--o-bad)]">
      {error}
    </p>
  );

  return (
    <Panel title="Link and code">
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 basis-64 truncate rounded-xl bg-[var(--tint)] px-3 py-3 font-mono text-[12.5px] text-[var(--ink-2)]">{link}</code>
        <CopyButton text={link} label="Copy link" />
        <a className="btn btn-line" target="_blank" rel="noopener" href={wa(phone, `Your house tour is ready: ${link}\n\nI'll send the code in a separate message.`)}>
          <Send className="h-4 w-4" aria-hidden /> WhatsApp
        </a>
      </div>

      <div className="mt-6 divide-y divide-[var(--line)] border-t border-[var(--line)]">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <p className="text-[14.5px] font-medium">Code</p>
            <p className="mt-0.5 text-[13px] text-[var(--ink-3)]">{codeAt ? `Set ${new Date(codeAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" })}. ` : ""}Only a scrambled copy is kept, so an old code can&apos;t be shown again.</p>
          </div>
          <button type="button" className="btn btn-line" onClick={() => setAsk("code")}>
            <KeyRound className="h-4 w-4" aria-hidden /> Change code
          </button>
        </div>
        <form
          className="flex flex-wrap items-end justify-between gap-3 py-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => setHomeExpiry(slug, date || null), () => toast(date ? "End date saved" : "End date removed"));
          }}
        >
          <label className="grid text-[14.5px] font-medium">
            Link ends on
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field mt-2 !w-48 font-normal" />
          </label>
          <div className="flex gap-2">
            {date && (
              <button type="button" className="btn !px-3 text-[var(--ink-2)]" onClick={() => setDate("")}>
                No end date
              </button>
            )}
            <button className="btn btn-line" disabled={busy || date === (ends ?? "")}>
              Save date
            </button>
          </div>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
          <div>
            <p className="text-[14.5px] font-medium">{status === "off" ? "The link is off" : status === "expired" ? "The link has ended" : "The link is on"}</p>
            <p className="mt-0.5 text-[13px] text-[var(--ink-3)]">{status === "off" ? "Nobody can open the house, even with the code." : status === "expired" ? "Choose a later date to open it again." : "Anyone with the link and code can look around."}</p>
          </div>
          {status === "off" ? (
            <button type="button" className="btn btn-solid" disabled={busy} onClick={() => run(() => setHomeOpen(slug, true), () => toast("The link is on"))}>
              <Power className="h-4 w-4" aria-hidden /> Switch on
            </button>
          ) : (
            <button type="button" className="btn btn-line" onClick={() => setAsk("off")}>
              <Power className="h-4 w-4" aria-hidden /> Switch off
            </button>
          )}
        </div>
        {door && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4">
            <div>
              <p className="text-[14.5px] font-medium">
                {door.name} access is {door.on ? "on" : "off"}
              </p>
              <p className="mt-0.5 text-[13px] text-[var(--ink-3)]">{door.on ? `${door.name} opens this house without a code.` : `${door.name} can't open this house. The link and code still work.`}</p>
            </div>
            {door.on ? (
              <button type="button" className="btn btn-line" onClick={() => setAsk("door")}>
                <Power className="h-4 w-4" aria-hidden /> Switch off
              </button>
            ) : (
              <button type="button" className="btn btn-solid" disabled={busy} onClick={() => run(() => setHomeDoor(slug, true), () => toast(`${door.name} access is on`))}>
                <Power className="h-4 w-4" aria-hidden /> Switch on
              </button>
            )}
          </div>
        )}
      </div>
      {!ask && <div className="mt-3 empty:hidden">{problem}</div>}

      <Sheet open={ask === "door"} onClose={close} label={`Switch off ${door?.name ?? "app"} access`} side="bottom">
        <div className="p-6">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Switch off {door?.name} access?</h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--ink-2)]">Anyone who came in through {door?.name} loses access at once. The link and code you share with others keep working, and you can switch this back on later.</p>
          <div className="mt-3 empty:hidden">{problem}</div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="btn o-danger" disabled={busy} onClick={() => run(() => setHomeDoor(slug, false), () => (close(), toast(`${door?.name} access is off`)))}>
              {busy ? "Switching off…" : "Switch off"}
            </button>
            <button type="button" className="btn btn-line" onClick={close}>
              Keep it on
            </button>
          </div>
        </div>
      </Sheet>

      <Sheet open={ask === "off"} onClose={close} label="Switch off the link" side="bottom">
        <div className="p-6">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Switch off {name}?</h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--ink-2)]">Everyone loses access at once, including people looking at it now. You can switch it back on later with the same link and code.</p>
          <div className="mt-3 empty:hidden">{problem}</div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" className="btn o-danger" disabled={busy} onClick={() => run(() => setHomeOpen(slug, false), () => (close(), toast("The link is off")))}>
              {busy ? "Switching off…" : "Switch off"}
            </button>
            <button type="button" className="btn btn-line" onClick={close}>
              Keep it on
            </button>
          </div>
        </div>
      </Sheet>

      <Sheet open={ask === "code"} onClose={close} label="Change the code" side="bottom">
        <div className="p-6">
          {fresh ? (
            <>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em]">The new code</h2>
              <p className="mt-4 select-all rounded-2xl bg-[var(--tint)] py-5 text-center font-mono text-[34px] font-semibold tracking-[0.18em]">{fresh}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-[var(--ink-2)]">Copy it now. It isn&apos;t shown again after you close this.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <CopyButton text={fresh} label="Copy code" className="btn btn-solid" />
                <a className="btn btn-line" target="_blank" rel="noopener" href={wa(phone, `The code for your house tour is ${fresh}`)}>
                  <Send className="h-4 w-4" aria-hidden /> WhatsApp
                </a>
                <button type="button" className="btn text-[var(--ink-2)]" onClick={close}>
                  Done
                </button>
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(() => setHomeCode(slug, own.trim() || undefined), (r) => setFresh((r as { code: string }).code));
              }}
            >
              <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Change the code?</h2>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--ink-2)]">The old code stops working and everyone who used it has to enter the new one.</p>
              <label className="mt-5 block text-[14px] font-medium">
                Your own code <span className="font-normal text-[var(--ink-3)]">(leave empty and I&apos;ll make one)</span>
                <input value={own} onChange={(e) => setOwn(e.target.value.toUpperCase())} maxLength={12} autoComplete="off" autoCapitalize="characters" spellCheck={false} className="field mt-2 font-mono tracking-[0.12em]" aria-describedby="code-rule" />
              </label>
              <p id="code-rule" className="mt-2 text-[13px] text-[var(--ink-3)]">
                6 to 12 letters and numbers.
              </p>
              <div className="mt-3 empty:hidden">{problem}</div>
              <div className="mt-6 flex flex-wrap gap-2">
                <button className="btn btn-solid" disabled={busy}>
                  {busy ? "Changing…" : "Change code"}
                </button>
                <button type="button" className="btn btn-line" onClick={close}>
                  Keep the old one
                </button>
              </div>
            </form>
          )}
        </div>
      </Sheet>
    </Panel>
  );
}

export function CommentsCard({ slug, comments, fresh }: { slug: string; comments: (HomeComment & { when: string })[]; fresh: number }) {
  const [busy, start] = useTransition();
  return (
    <Panel
      title={fresh ? `Comments, ${fresh} new` : "Comments"}
      action={
        fresh > 0 && (
          <button
            type="button"
            disabled={busy}
            className="btn btn-line !h-9 !px-4 !text-[13px]"
            onClick={() =>
              start(async () => {
                const r = await readHomeComments(slug, comments[0].at).catch(() => ({ error: NET }));
                if ("error" in r) toast(r.error);
              })
            }
          >
            Mark as read
          </button>
        )
      }
    >
      {comments.length ? (
        <ul className="divide-y divide-[var(--line)]">
          {comments.map((c, i) => (
            <li key={c.id} className="py-4 first:pt-0 last:pb-0">
              <p className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink-3)]">
                <span className="o-chip" data-tone={i < fresh ? "accent" : undefined}>
                  {c.room}
                </span>
                {c.name || "No name"} · <span className="tabular-nums">{c.when}</span>
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{c.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-3 text-[14px] text-[var(--ink-3)]">
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden /> When a client comments on a room, it shows here and on Telegram.
        </p>
      )}
    </Panel>
  );
}

export function ClientCard({ slug, leads, leadId, fee, renews }: { slug: string; leads: { id: number; title: string }[]; leadId: number | null; fee: string; renews: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <Panel title="Client">
      <form
        className="grid gap-4 sm:grid-cols-2 [&_label]:text-[13.5px] [&_label]:font-medium"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          start(async () => {
            const r = await saveHomeClient(slug, { leadId: Number(f.get("lead")) || null, fee: String(f.get("fee") ?? ""), renews: String(f.get("renews") ?? "") }).catch(() => ({ error: NET }));
            setError("error" in r ? r.error : null);
            if (!("error" in r)) toast("Client details saved");
          });
        }}
      >
        <label className="sm:col-span-2">
          Lead
          <select name="lead" defaultValue={leadId ?? ""} className="field mt-2 font-normal">
            <option value="">Not linked</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Build fee (GHS)
          <input name="fee" inputMode="decimal" defaultValue={fee} className="field mt-2 font-normal" />
        </label>
        <label>
          Renews on
          <input name="renews" type="date" defaultValue={renews} className="field mt-2 font-normal" />
        </label>
        {error && (
          <p role="alert" className="text-[13.5px] font-medium text-[var(--o-bad)] sm:col-span-2">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <button className="btn btn-line" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
          {leadId && (
            <a href={`/office/leads?open=${leadId}`} className="btn !px-3 text-[var(--ink-2)]">
              Open the lead
            </a>
          )}
        </div>
      </form>
    </Panel>
  );
}
