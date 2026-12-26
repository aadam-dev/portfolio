import Board from "../../ui/Board";
import ImportCsv from "../../ui/ImportCsv";
import WorkoutStart from "../../ui/WorkoutStart";
import { load } from "../../ui/load";
import { KINDS } from "@/lib/office/kinds";
import { NoDb, Page, PageHead, Stages } from "../../ui/parts";

export const dynamic = "force-dynamic";

const HEAD: Record<string, [title: string, about: string]> = {
  reading: ["Reading", "Books to read, the one open now, and the one thing worth keeping from each."],
  study: ["Study", "What I'm learning, what done looks like, and the steps to get there. Keep no more than three in progress at once."],
  workout: ["Workout", "The week at a glance. Drag a session to another day, or open it to change the exercises."],
  grad: ["Grad school", "Programmes, deadlines and what each application still needs. A new programme starts with a standard requirements list."],
  notes: ["Notes", "Every note, including the ones archived off the desk. Notes you write here show up on the desk as stickies."],
};

export default async function Life({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "reading" } = await searchParams;
  const d = await load(["book", "workout", "study", "grad", "note"]);
  if (!d) return <NoDb />;
  const [title, about] = HEAD[tab] ?? HEAD.reading;
  return (
    <Page>
      <PageHead title={title}>{about}</PageHead>
      {tab === "workout" ? (
        <>
          <div className="mb-4 flex flex-wrap items-start gap-2">
            {d.of("workout").length === 0 && <WorkoutStart />}
            <ImportCsv kind="workout" noun="session" hint="Paste a plan with a header row: title, stage (the day: mon to sun), exercises. One exercise per line inside a quoted cell." example={'title,stage,exercises\nLower body,mon,"Squats 4×6\nRomanian deadlift 3×8"'} />
          </div>
          <Board kind="workout" rows={d.of("workout")} compact />
        </>
      ) : tab === "study" ? (
        <>
          <Stages stages={KINDS.study.stages} rows={d.of("study")} />
          <div className="mb-4">
            <ImportCsv kind="study" noun="study item" hint="Paste a plan with a header row: title, stage (queued, active, done), area, goal, hours, link, target (YYYY-MM-DD), checklist (steps split with |), notes." example={"title,stage,area,goal,hours,target,checklist\nPython for data,active,Python,Comfortable in NumPy and pandas,5,2026-12-31,Basics|NumPy|pandas"} />
          </div>
          <Board kind="study" rows={d.of("study")} />
        </>
      ) : tab === "grad" ? (
        <>
          <Stages stages={KINDS.grad.stages} rows={d.of("grad")} />
          <Board kind="grad" rows={d.of("grad")} />
        </>
      ) : tab === "notes" ? (
        <Board kind="note" rows={d.of("note")} />
      ) : (
        <>
          <Stages stages={KINDS.book.stages} rows={d.of("book")} />
          <div className="mb-4">
            <ImportCsv kind="book" noun="book" hint="Paste a reading list with a header row: title, author, stage (to-read, reading, done), takeaway. Books already on the shelf are skipped." example={"title,author,stage\nThe Mom Test,Rob Fitzpatrick,to-read"} />
          </div>
          <Board kind="book" rows={d.of("book")} />
        </>
      )}
    </Page>
  );
}
