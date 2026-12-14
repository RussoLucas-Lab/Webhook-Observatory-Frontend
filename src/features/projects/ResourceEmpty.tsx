import { EmptyState } from "@/components/common/EmptyState";
import { ProjectSetupGuide } from "./ProjectSetupGuide";
import { useSetupProgress } from "./use-setup-progress";

interface ResourceEmptyProps {
  projectId: string;
  title: string;
  onCreateEndpoint: (opener: HTMLElement) => void;
}

/** An empty tab of a project: what is missing and how to add it. */
export function ResourceEmpty({ projectId, title, onCreateEndpoint }: ResourceEmptyProps) {
  const progress = useSetupProgress(projectId);
  return (
    <EmptyState
      title={title}
      action={
        <ProjectSetupGuide
          projectId={projectId}
          progress={progress}
          onCreateEndpoint={onCreateEndpoint}
        />
      }
    />
  );
}
