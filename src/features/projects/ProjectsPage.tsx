import { useRef, useState, type MouseEvent } from "react";
import { Plus } from "lucide-react";
import { useProjectsInfinite } from "@/api/hooks/use-projects";
import { EmptyState } from "@/components/common/EmptyState";
import { WriteButton } from "@/features/session/write-access";
import { NewProjectDialog } from "./NewProjectDialog";
import { PaginatedCard } from "./PaginatedCard";
import { ProjectsTable } from "./ProjectsTable";
import { SetupGuide } from "./SetupGuide";
import { buildSetupSteps } from "./setup-steps";

const FIRST_RUN = buildSetupSteps({
  project: "todo",
  endpoint: "todo",
  destination: "todo",
  link: "todo",
});

export default function ProjectsPage() {
  const list = useProjectsInfinite();
  const [creating, setCreating] = useState(false);
  const opener = useRef<HTMLElement>(null);

  function openDialog(event: MouseEvent<HTMLButtonElement>) {
    opener.current = event.currentTarget;
    setCreating(true);
  }

  return (
    <div className="flex max-w-5xl flex-col gap-3 px-5 py-4">
      <div className="flex items-center justify-between gap-2.5">
        <h1 className="text-title font-semibold">Projects</h1>
        <WriteButton size="sm" onClick={openDialog}>
          <Plus aria-hidden="true" />
          New project
        </WriteButton>
      </div>
      <PaginatedCard
        list={list}
        errorTitle="Could not load projects"
        columns={3}
        empty={
          <EmptyState
            title="No projects yet"
            description="Four steps to your first forwarded webhook."
            action={
              <SetupGuide
                steps={FIRST_RUN}
                actions={{
                  project: (
                    <WriteButton size="sm" onClick={openDialog}>
                      Create project
                    </WriteButton>
                  ),
                }}
              />
            }
          />
        }
      >
        {(projects) => <ProjectsTable projects={projects} />}
      </PaginatedCard>
      <NewProjectDialog open={creating} onClose={() => setCreating(false)} openerRef={opener} />
    </div>
  );
}
