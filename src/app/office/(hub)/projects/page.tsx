import Board from "../../ui/Board";
import { load } from "../../ui/load";
import { NoDb, Page, PageHead } from "../../ui/parts";

export const dynamic = "force-dynamic";

const HEAD: Record<string, [string, string]> = {
  projects: ["Projects", "What is being built, and who it is for."],
  tasks: ["Tasks", "The work behind the projects."],
  shipped: ["Shipped", "What has gone out the door."],
};

export default async function Projects({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "projects" } = await searchParams;
  const d = await load(["project", "task", "ship"]);
  if (!d) return <NoDb />;
  const projects = d.of("project").map((p) => ({ id: p.id, title: p.title }));
  return (
    <Page>
      <PageHead title={HEAD[tab]?.[0] ?? "Projects"}>{HEAD[tab]?.[1] ?? HEAD.projects[1]}</PageHead>
      {tab === "tasks" ? <Board kind="task" rows={d.of("task")} projects={projects} /> : tab === "shipped" ? <Board kind="ship" rows={d.of("ship")} projects={projects} /> : <Board kind="project" rows={d.of("project")} />}
    </Page>
  );
}
