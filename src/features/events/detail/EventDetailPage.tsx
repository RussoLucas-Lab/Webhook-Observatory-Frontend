import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { SearchX } from "lucide-react";
import { isApiError } from "@/api/errors";
import { useEventDetail } from "@/api/hooks/use-event-detail";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { NotFoundState } from "@/components/common/NotFoundState";
import { SkeletonCard, SkeletonLines } from "@/components/common/Skeletons";
import { Button } from "@/components/ui/button";
import { DeliverySheet } from "@/features/deliveries/detail/DeliverySheet";
import { useDeliverySheet } from "@/features/deliveries/detail/use-delivery-sheet";
import { useLive } from "@/features/live/live-context";
import { isUuid } from "@/lib/utils";
import { DeliveriesPanel } from "./DeliveriesPanel";
import { EventHeader } from "./EventHeader";
import { EventMeta } from "./EventMeta";
import { EventTabs } from "./EventTabs";
import { ReplayDialog } from "./ReplayDialog";

const PAGE = "flex flex-col gap-3 px-5 py-4";

function BackToEvents() {
  return (
    <Button asChild variant="outline" size="sm">
      <Link to="/events">Back to Events</Link>
    </Button>
  );
}

function DetailSkeleton() {
  return (
    <div className={PAGE}>
      <SkeletonLines lines={1} className="w-72" />
      <SkeletonCard />
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <SkeletonCard className="h-64" />
        <SkeletonCard className="h-64" />
      </div>
    </div>
  );
}

export default function EventDetailPage() {
  const { id = "" } = useParams();
  const sheet = useDeliverySheet();

  return (
    <>
      <EventDetail id={id} onOpenDelivery={sheet.open} />
      <DeliverySheet
        deliveryId={sheet.deliveryId}
        onClose={sheet.close}
        onRestoreFocus={sheet.restoreFocus}
      />
    </>
  );
}

function EventDetail({
  id,
  onOpenDelivery,
}: {
  id: string;
  onOpenDelivery: (deliveryId: string) => void;
}) {
  const detail = useEventDetail(id);
  const { reportUpdated } = useLive();
  const [raw, setRaw] = useState(false);
  const [replayOpen, setReplayOpen] = useState(false);
  const replayButton = useRef<HTMLButtonElement>(null);

  const { dataUpdatedAt } = detail;
  useEffect(() => reportUpdated(dataUpdatedAt), [dataUpdatedAt, reportUpdated]);

  if (!isUuid(id)) {
    return (
      <div className={PAGE}>
        <EmptyState
          icon={SearchX}
          title="Event not found"
          heading
          description={
            <>
              <p className="font-mono text-xs break-all">{id}</p>
              <p>That is not a valid event id.</p>
            </>
          }
          action={<BackToEvents />}
        />
      </div>
    );
  }

  // A 404 wins over the data loaded earlier: the event was swept while it was open.
  if (detail.isError && isApiError(detail.error) && detail.error.status === 404) {
    return (
      <div className={PAGE}>
        <NotFoundState resource="event" id={id} action={<BackToEvents />} heading />
      </div>
    );
  }

  if (!detail.data) {
    if (!detail.isError) return <DetailSkeleton />;
    const error = isApiError(detail.error) ? detail.error : null;
    return (
      <div className={PAGE}>
        <ErrorState
          title="Could not load event"
          heading
          detail={error?.detail ?? detail.error.message}
          requestId={error?.requestId ?? undefined}
          onRetry={() => void detail.refetch()}
        />
      </div>
    );
  }

  const event = detail.data;
  return (
    <div className={PAGE}>
      <EventHeader event={event} onReplay={() => setReplayOpen(true)} replayRef={replayButton} />
      <EventMeta event={event} />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <EventTabs event={event} raw={raw} onRawChange={setRaw} />
        <DeliveriesPanel deliveries={event.deliveries} onOpen={onOpenDelivery} />
      </div>
      <ReplayDialog
        event={event}
        open={replayOpen}
        onOpenChange={setReplayOpen}
        returnFocusRef={replayButton}
      />
    </div>
  );
}
