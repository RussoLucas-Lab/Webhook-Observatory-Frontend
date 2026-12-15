import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { WriteButton } from "@/features/session/write-access";
import { SetupGuide } from "./SetupGuide";
import type { SetupProgress } from "./use-setup-progress";

/** Opens the form of a new resource; the opener gets the focus back. */
export type OnCreate = (resource: "endpoint" | "destination", opener: HTMLElement) => void;

interface ProjectSetupGuideProps {
  progress: SetupProgress;
  onCreate: OnCreate;
}

/** The setup guide of an existing project, with the actions of its steps. */
export function ProjectSetupGuide({ progress, onCreate }: ProjectSetupGuideProps) {
  const { steps, linkTarget } = progress;
  return (
    <SetupGuide
      steps={steps}
      actions={{
        endpoint: (
          <WriteButton size="sm" onClick={(event) => onCreate("endpoint", event.currentTarget)}>
            Create endpoint
          </WriteButton>
        ),
        destination: (
          <WriteButton size="sm" onClick={(event) => onCreate("destination", event.currentTarget)}>
            Create destination
          </WriteButton>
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
