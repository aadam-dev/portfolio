import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileText } from "lucide-react";
import { getPlan, PLAN_ID, type PlanFile } from "@/lib/office/homes";
import { day, Trouble } from "../../../../ui/homes/bits";
import { PlanActions } from "../../../../ui/homes/PlanActions";
import { Page, PageHead, Panel } from "../../../../ui/parts";

export const dynamic = "force-dynamic";

const SLOTS: [PlanFile["slot"], string][] = [
  ["plan", "Floor plans"],
  ["place", "The plot or building"],
  ["style", "The look they want"],
];
const FLAG: Record<string, string> = { small: "May be too small to read", dark: "Dark", blurry: "Blurry", "not-plan": "May not be a floor plan" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!PLAN_ID.test(id)) notFound();
  const r = await getPlan(id);
  if (!r.ok && r.status === 404) notFound();
  const back = (
    <Link href="/office/homes" className="mb-3 inline-flex min-h-11 items-center gap-2 text-[13.5px] text-[var(--ink-3)] hover:text-[var(--foreground)] md:min-h-8">
      <ArrowLeft className="h-4 w-4" aria-hidden /> Homes
    </Link>
  );
  if (!r.ok)
    return (
      <Page>
        {back}
        <Trouble>{r.error}</Trouble>
      </Page>
    );
  const p = r.data;
  return (
    <Page>
      {back}
      <PageHead title={p.name} actions={<PlanActions id={id} fresh={p.status === "new"} />}>
        {p.unfinished ? "Started" : "Sent"} {day(p.at)}. Reference {id.slice(-6).toUpperCase()}.
      </PageHead>
      {p.unfinished && (
        <p className="card mb-5 px-5 py-4 text-[14px] leading-relaxed text-[var(--ink-2)]">Their upload stopped before every file arrived, so they never got a reference. Their details are here, so you can ask them to send it again.</p>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          {SLOTS.map(([slot, title]) => {
            const files = p.files.map((f, n) => ({ ...f, n })).filter((f) => f.slot === slot);
            return files.length ? (
              <Panel key={slot} title={title}>
                <ul className="grid gap-4 sm:grid-cols-2">
                  {files.map((f) => (
                    <li key={f.n}>
                      {f.missing ? (
                        <span className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-[var(--line)] text-[14px] text-[var(--ink-3)]">Didn&apos;t arrive</span>
                      ) : (
                      <a href={`/office/homes-file/${id}/${f.n}`} target="_blank" rel="noopener" className="block overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--tint)]">
                        {f.type === "application/pdf" ? (
                          <span className="flex aspect-[4/3] flex-col items-center justify-center gap-2 text-[14px] text-[var(--ink-2)]">
                            <FileText className="h-8 w-8" aria-hidden /> Open the PDF
                          </span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element -- private file behind the sign-in
                          <img src={`/office/homes-file/${id}/${f.n}`} alt={`${title}: ${f.name}`} loading="lazy" className="aspect-[4/3] w-full object-contain" />
                        )}
                      </a>
                      )}
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink-3)]">
                        <span className="truncate">{f.name}</span>
                        {f.flags.map((x) => (
                          <span key={x} className="o-chip" data-tone="soon">
                            {FLAG[x] ?? x}
                          </span>
                        ))}
                      </p>
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null;
          })}
        </div>
        <Panel title="Details">
          <dl className="grid gap-4 text-[14.5px] [&_dt]:text-[13px] [&_dt]:text-[var(--ink-3)]">
            <div>
              <dt>Reply to</dt>
              <dd className="mt-0.5 select-all break-words">{p.contact}</dd>
            </div>
            {p.where && (
              <div>
                <dt>Building in</dt>
                <dd className="mt-0.5">{p.where}</dd>
              </div>
            )}
            {p.note && (
              <div>
                <dt>Their note</dt>
                <dd className="mt-0.5 whitespace-pre-wrap break-words leading-relaxed">{p.note}</dd>
              </div>
            )}
          </dl>
        </Panel>
      </div>
    </Page>
  );
}
