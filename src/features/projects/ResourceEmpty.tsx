import { EmptyState } from "@/components/common/EmptyState";
import { SetupGuide } from "./SetupGuide";
import { useSetupProgress } from "./use-setup-progress";

/** An empty tab of a project: what is missing and how to add it. */
export function ResourceEmpty({ projectId, title }: { projectId: string; title: string }) {
  const { steps } = useSetupProgress(projectId);
  return <EmptyState title={title} action={<SetupGuide steps={steps} projectId={projectId} />} />;
}
