import { useMemo } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { SkeletonLines } from "@/components/common/Skeletons";
import { EventsList } from "@/features/events/EventsList";
import { ProjectSetupGuide } from "./ProjectSetupGuide";
import { isSetupComplete } from "./setup-steps";
import { useSetupProgress } from "./use-setup-progress";

interface ProjectEventsTabProps {
  projectId: string;
  onCreateEndpoint: (opener: HTMLElement) => void;
}

/** The guide while a step is missing; a finished setup is just waiting for a webhook. */
function NoEvents({ projectId, onCreateEndpoint }: ProjectEventsTabProps) {
  const progress = useSetupProgress(projectId);
  if (progress.pending) return <SkeletonLines className="mx-auto w-full max-w-xl px-4 py-10" />;
  const complete = isSetupComplete(progress.steps);
  return (
    <EmptyState
      title="No events yet"
      description={
        complete ? "Events appear here when a webhook is sent to an ingest URL." : undefined
      }
      action={
        complete ? undefined : (
          <ProjectSetupGuide
            projectId={projectId}
            progress={progress}
            onCreateEndpoint={onCreateEndpoint}
          />
        )
      }
    />
  );
}

export function ProjectEventsTab({ projectId, onCreateEndpoint }: ProjectEventsTabProps) {
  const query = useMemo(() => ({ project_id: projectId }), [projectId]);
  return (
    <EventsList
      query={query}
      empty={<NoEvents projectId={projectId} onCreateEndpoint={onCreateEndpoint} />}
    />
  );
}
