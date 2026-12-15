import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { Link, useParams } from "react-router";
import { isApiError } from "@/api/errors";
import { useEndpoint, type Endpoint } from "@/api/hooks/use-endpoints";
import { projectDetailOptions } from "@/api/hooks/use-projects";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SkeletonCard, SkeletonLines } from "@/components/common/Skeletons";
import { Button } from "@/components/ui/button";
import { isUuid } from "@/lib/utils";
import { DedupCard } from "./DedupCard";
import { EndpointHeader } from "./EndpointHeader";
import { IngestUrlCard } from "./IngestUrlCard";
import { LinkedDestinations } from "./LinkedDestinations";
import { RecentEvents } from "./RecentEvents";
import { SignatureCard } from "./SignatureCard";

const PAGE = "flex max-w-[960px] flex-col gap-3.5 px-5 py-4";

/** Not `NotFoundState`: endpoints are never removed by retention. */
function EndpointNotFound({ id }: { id: string }) {
  return (
    <div className={PAGE}>
      <EmptyState
        icon={SearchX}
        title="Endpoint not found"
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

function Loaded({ endpoint }: { endpoint: Endpoint }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // For the breadcrumb and its link back. A cached project isn't requested again, and a
  // failure isn't shown: the crumb keeps the short id.
  useQuery({ ...projectDetailOptions(endpoint.project_id), staleTime: Infinity });

  return (
    <div className={PAGE}>
      <EndpointHeader endpoint={endpoint} headingRef={headingRef} />
      <IngestUrlCard tokenPrefix={endpoint.token_prefix} />
      <div className="grid gap-3.5 md:grid-cols-2">
        <SignatureCard endpoint={endpoint} />
        <DedupCard endpoint={endpoint} />
      </div>
      <LinkedDestinations endpoint={endpoint} />
      <RecentEvents endpointId={endpoint.id} />
    </div>
  );
}

function EndpointDetail({ id }: { id: string }) {
  const endpoint = useEndpoint(id);

  const notFound = isApiError(endpoint.error) && endpoint.error.status === 404;
  if (!isUuid(id) || notFound) return <EndpointNotFound id={id} />;

  if (!endpoint.data) {
    if (!endpoint.isError) {
      return (
        <div className={PAGE}>
          <SkeletonLines lines={2} className="w-72" />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      );
    }
    const error = isApiError(endpoint.error) ? endpoint.error : null;
    return (
      <div className={PAGE}>
        <ErrorState
          title="Could not load endpoint"
          heading
          detail={error?.detail ?? endpoint.error.message}
          requestId={error?.requestId ?? undefined}
          onRetry={() => void endpoint.refetch()}
        />
      </div>
    );
  }

  return <Loaded endpoint={endpoint.data} />;
}

export default function EndpointDetailPage() {
  const { id = "" } = useParams();
  // Keyed: no draft or dialog carries over to another endpoint.
  return <EndpointDetail key={id} id={id} />;
}
