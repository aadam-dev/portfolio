import Board from "../../ui/Board";
import ImportCsv from "../../ui/ImportCsv";
import Tabs from "../../ui/Tabs";
import WorkoutStart from "../../ui/WorkoutStart";
import { load } from "../../ui/load";
import { Hint, NoDb, Page, PageHead } from "../../ui/parts";

export const dynamic = "force-dynamic";

export default async function Life({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "reading" } = await searchParams;
  const d = await load(["book", "workout", "study", "grad", "note"]);
  if (!d) return <NoDb />;
  return (
    <Page>
      <PageHead title="Life">Reading, study, training, grad school and loose notes. The parts of the week that are not client work.</PageHead>
      <Tabs
        base="/office/life"
        on={tab}
        tabs={[
          ["reading", `Reading · ${d.of("book").length}`],
          ["study", `Study · ${d.of("study").length}`],
          ["workout", "Workout"],
          ["grad", `Grad school · ${d.of("grad").length}`],
          ["notes", `Notes · ${d.of("note").length}`],
        ]}
      />
      {tab === "workout" ? (
        <>
          <Hint>The week at a glance. Drag a session to another day; open it to change the exercises.</Hint>
          <div className="mb-4 flex flex-wrap items-start gap-2">
            {d.of("workout").length === 0 && <WorkoutStart />}
            <ImportCsv kind="workout" noun="session" hint="Paste a plan with a header row: title, stage (the day: mon to sun), exercises. One exercise per line inside a quoted cell." example={'title,stage,exercises\nLower body,mon,"Squats 4×6\nRomanian deadlift 3×8"'} />
          </div>
          <Board kind="workout" rows={d.of("workout")} compact />
        </>
      ) : tab === "study" ? (
        <>
          <Hint>What I&apos;m learning, what done looks like, and the steps to get there. Keep no more than three in progress at once.</Hint>
          <div className="mb-4">
            <ImportCsv kind="study" noun="study item" hint="Paste a plan with a header row: title, stage (queued, active, done), area, goal, hours, link, target (YYYY-MM-DD), checklist (steps split with |), notes." example={"title,stage,area,goal,hours,target,checklist\nPython for data,active,Python,Comfortable in NumPy and pandas,5,2026-12-31,Basics|NumPy|pandas"} />
          </div>
          <Board kind="study" rows={d.of("study")} />
        </>
      ) : tab === "grad" ? (
        <>
          <Hint>Programmes, deadlines and what each application still needs. A new programme starts with a standard requirements list.</Hint>
          <Board kind="grad" rows={d.of("grad")} />
        </>
      ) : tab === "notes" ? (
        <>
          <Hint>Every note, including the ones archived off the desk. Notes you write here show up on the desk as stickies.</Hint>
          <Board kind="note" rows={d.of("note")} />
        </>
      ) : (
        <>
          <div className="mb-4">
            <ImportCsv kind="book" noun="book" hint="Paste a reading list with a header row: title, author, stage (to-read, reading, done), takeaway. Books already on the shelf are skipped." example={"title,author,stage\nThe Mom Test,Rob Fitzpatrick,to-read"} />
          </div>
          <Board kind="book" rows={d.of("book")} />
        </>
      )}
    </Page>
  );
}
