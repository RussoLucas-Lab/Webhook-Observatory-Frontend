import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { Link, useParams } from "react-router";
import { isApiError } from "@/api/errors";
import { useDestination, type Destination } from "@/api/hooks/use-destinations";
import { projectDetailOptions } from "@/api/hooks/use-projects";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { SkeletonCard, SkeletonLines } from "@/components/common/Skeletons";
import { Button } from "@/components/ui/button";
import { DeliverySheet } from "@/features/deliveries/detail/DeliverySheet";
import { useDeliverySheet } from "@/features/deliveries/detail/use-delivery-sheet";
import { isUuid } from "@/lib/utils";
import { DestinationDeliveries } from "./DestinationDeliveries";
import { DestinationForm } from "./DestinationForm";
import { DestinationHeader } from "./DestinationHeader";
import { ReceivesHelp } from "./ReceivesHelp";
import { useDestinationWriter } from "./use-destination-writer";

const PAGE = "flex flex-col gap-3 px-5 py-4";
/** Stacked below 1280 px: the deliveries would be too narrow beside the form. */
const COLUMNS = "grid items-start gap-6 px-5 py-4 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)]";

/** Not `NotFoundState`: destinations are never removed by retention. */
function DestinationNotFound({ id }: { id: string }) {
  return (
    <div className={PAGE}>
      <EmptyState
        icon={SearchX}
        title="Destination not found"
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

function Loaded({ destination }: { destination: Destination }) {
  const writer = useDestinationWriter(destination);
  const sheet = useDeliverySheet();
  const selectedTab = useRef<HTMLButtonElement>(null);
  // For the breadcrumb and its link back. A cached project isn't requested again, and a
  // failure isn't shown: the crumb keeps the short id.
  useQuery({ ...projectDetailOptions(destination.project_id), staleTime: Infinity });

  return (
    <div className={COLUMNS}>
      <div className="flex min-w-0 flex-col gap-3">
        <DestinationHeader destination={destination} writer={writer} />
        <DestinationForm destination={destination} writer={writer} />
        <ReceivesHelp destination={destination} />
      </div>
      <DestinationDeliveries
        destination={destination}
        onOpen={sheet.open}
        selectedRef={selectedTab}
      />
      <DeliverySheet
        deliveryId={sheet.deliveryId}
        onClose={sheet.close}
        onRestoreFocus={() => {
          if (!sheet.restoreFocus()) selectedTab.current?.focus();
          return true;
        }}
      />
    </div>
  );
}

function DestinationDetail({ id }: { id: string }) {
  const destination = useDestination(id);

  const notFound = isApiError(destination.error) && destination.error.status === 404;
  if (!isUuid(id) || notFound) return <DestinationNotFound id={id} />;

  if (!destination.data) {
    if (!destination.isError) {
      return (
        <div className={PAGE}>
          <SkeletonLines lines={2} className="w-72" />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      );
    }
    const error = isApiError(destination.error) ? destination.error : null;
    return (
      <div className={PAGE}>
        <ErrorState
          title="Could not load destination"
          heading
          detail={error?.detail ?? destination.error.message}
          requestId={error?.requestId ?? undefined}
          onRetry={() => void destination.refetch()}
        />
      </div>
    );
  }

  return <Loaded destination={destination.data} />;
}

export default function DestinationDetailPage() {
  const { id = "" } = useParams();
  // Keyed: no draft or dialog carries over to another destination.
  return <DestinationDetail key={id} id={id} />;
}
