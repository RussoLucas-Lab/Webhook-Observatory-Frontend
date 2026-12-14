import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { SetupGuide } from "./SetupGuide";
import type { SetupProgress } from "./use-setup-progress";

interface ProjectSetupGuideProps {
  projectId: string;
  progress: SetupProgress;
  onCreateEndpoint: (opener: HTMLElement) => void;
}

/** The setup guide of an existing project, with the actions the app has for its steps. */
export function ProjectSetupGuide({
  projectId,
  progress,
  onCreateEndpoint,
}: ProjectSetupGuideProps) {
  const { steps, linkTarget } = progress;
  return (
    <SetupGuide
      steps={steps}
      projectId={projectId}
      actions={{
        endpoint: (
          <Button size="sm" onClick={(event) => onCreateEndpoint(event.currentTarget)}>
            Create endpoint
          </Button>
        ),
        link: linkTarget ? (
          <Button asChild size="sm">
            <Link to={`/endpoints/${linkTarget.id}`}>
              <span className="truncate">Link a destination to {linkTarget.name}</span>
            </Link>
          </Button>
        ) : null,
      }}
    />
  );
}
