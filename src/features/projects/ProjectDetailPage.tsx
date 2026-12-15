import { useState } from "react";
import { Link, useParams } from "react-router";
import { SearchX } from "lucide-react";
import { isApiError } from "@/api/errors";
import { useProject } from "@/api/hooks/use-projects";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SkeletonLines, SkeletonTable } from "@/components/common/Skeletons";
import { Button } from "@/components/ui/button";
import { isUuid } from "@/lib/utils";
import { ProjectHeader } from "./ProjectHeader";
import { ProjectTabs } from "./ProjectTabs";

const PAGE = "flex flex-col gap-3 px-5 py-4";

/** Not `NotFoundState`: projects are never removed by retention. */
function ProjectNotFound({ id }: { id: string }) {
  return (
    <div className={PAGE}>
      <EmptyState
        icon={SearchX}
        title="Project not found"
        heading
        description={<p className="font-mono text-xs break-all">{id}</p>}
        action={
          <Button asChild variant="outline" size="sm">
            <Link to="/projects">Back to Projects</Link>
          </Button>
        }
      />
    </div>
  );
}

function ProjectDetail({ id }: { id: string }) {
  const project = useProject(id);
  /** A save answered 404: the project is gone, whatever is cached. */
  const [gone, setGone] = useState(false);

  const notFound = isApiError(project.error) && project.error.status === 404;
  if (!isUuid(id) || gone || notFound) return <ProjectNotFound id={id} />;

  if (!project.data) {
    if (!project.isError) {
      return (
        <div className={PAGE}>
          <SkeletonLines lines={2} className="w-72" />
          <SkeletonTable rows={5} columns={6} />
        </div>
      );
    }
    const error = isApiError(project.error) ? project.error : null;
    return (
      <div className={PAGE}>
        <ErrorState
          title="Could not load project"
          heading
          detail={error?.detail ?? project.error.message}
          requestId={error?.requestId ?? undefined}
          onRetry={() => void project.refetch()}
        />
      </div>
    );
  }

  return (
    <div className={PAGE}>
      <ProjectHeader project={project.data} onNotFound={() => setGone(true)} />
      <ProjectTabs projectId={id} />
    </div>
  );
}

export default function ProjectDetailPage() {
  const { id = "" } = useParams();
  // Keyed: no draft or state carries over to another project.
  return <ProjectDetail key={id} id={id} />;
}
