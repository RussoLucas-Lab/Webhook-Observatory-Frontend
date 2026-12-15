import { EmptyState } from "@/components/common/EmptyState";
import { ProjectSetupGuide, type OnCreate } from "./ProjectSetupGuide";
import { useSetupProgress } from "./use-setup-progress";

interface ResourceEmptyProps {
  projectId: string;
  title: string;
  onCreate: OnCreate;
}

/** An empty tab of a project: what is missing and how to add it. */
export function ResourceEmpty({ projectId, title, onCreate }: ResourceEmptyProps) {
  const progress = useSetupProgress(projectId);
  return (
    <EmptyState
      title={title}
      action={<ProjectSetupGuide progress={progress} onCreate={onCreate} />}
    />
  );
}
