import { useMemo } from "react";
import { EmptyState } from "@/components/common/EmptyState";
import { SkeletonLines } from "@/components/common/Skeletons";
import { EventsList } from "@/features/events/EventsList";
import { SetupGuide } from "./SetupGuide";
import { isSetupComplete } from "./setup-steps";
import { useSetupProgress } from "./use-setup-progress";

/** The guide while a step is missing; a finished setup is just waiting for a webhook. */
function NoEvents({ projectId }: { projectId: string }) {
  const { steps, pending } = useSetupProgress(projectId);
  if (pending) return <SkeletonLines className="mx-auto w-full max-w-xl px-4 py-10" />;
  const complete = isSetupComplete(steps);
  return (
    <EmptyState
      title="No events yet"
      description={
        complete ? "Events appear here when a webhook is sent to an ingest URL." : undefined
      }
      action={complete ? undefined : <SetupGuide steps={steps} projectId={projectId} />}
    />
  );
}

export function ProjectEventsTab({ projectId }: { projectId: string }) {
  const query = useMemo(() => ({ project_id: projectId }), [projectId]);
  return <EventsList query={query} empty={<NoEvents projectId={projectId} />} />;
}
