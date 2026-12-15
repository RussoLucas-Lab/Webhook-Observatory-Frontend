import { useEffect, useRef, useState, type ReactNode } from "react";
import { RotateCw, SearchX } from "lucide-react";
import { Link } from "react-router";
import { isApiError } from "@/api/errors";
import {
  useDelivery,
  useDeliveryAttempts,
  useLoadEventForReplay,
} from "@/api/hooks/use-delivery-detail";
import type { EventDetail } from "@/api/hooks/use-event-detail";
import {
  resolveName,
  useProjectDestinations,
  useResourceIndex,
} from "@/api/hooks/use-resource-index";
import type { components } from "@/api/schema";
import { errorMessage } from "@/api/toast";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { NotFoundState } from "@/components/common/NotFoundState";
import { SectionCard } from "@/components/common/SectionCard";
import { SkeletonCard, SkeletonLines } from "@/components/common/Skeletons";
import { Button } from "@/components/ui/button";
import { ReplayDialog } from "@/features/events/detail/ReplayDialog";
import { WriteButton } from "@/features/session/write-access";
import { useLive } from "@/features/live/live-context";
import { deliveryDisplayStatus } from "@/lib/status";
import { isUuid } from "@/lib/utils";
import { AttemptTimeline } from "./AttemptTimeline";
import { CancelDeliveryDialog } from "./CancelDeliveryDialog";
import { DeliveryBanner } from "./DeliveryBanner";
import { DeliveryFooter } from "./DeliveryFooter";
import { DeliveryHeader } from "./DeliveryHeader";
import { DeliveryMeta } from "./DeliveryMeta";
import { deliveryNotice, footerText } from "./delivery-text";

type Delivery = components["schemas"]["DeliveryRead"];
type Variant = "page" | "sheet";

const PAGE = "flex flex-col gap-3 px-5 py-4";

function BackToDeliveries() {
  return (
    <Button asChild variant="outline" size="sm">
      <Link to="/deliveries">Back to Deliveries</Link>
    </Button>
  );
}

/** Frame of the states without a delivery. The sheet keeps its controls in all of them. */
function StateFrame({
  variant,
  sheetActions,
  children,
}: {
  variant: Variant;
  sheetActions?: ReactNode;
  children: ReactNode;
}) {
  if (variant === "page") return <div className={PAGE}>{children}</div>;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex justify-end gap-1 px-4 pt-3">{sheetActions}</div>
      <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">{children}</div>
    </div>
  );
}

interface ContentProps {
  delivery: Delivery;
  attempts: ReturnType<typeof useDeliveryAttempts>;
  variant: Variant;
  sheetActions?: ReactNode;
}

function DeliveryContent({ delivery, attempts, variant, sheetActions }: ContentProps) {
  const index = useResourceIndex();
  const destination = index.destinations.get(delivery.destination_id);
  const name = resolveName(index.destinations, delivery.destination_id);

  const [cancelOpen, setCancelOpen] = useState(false);
  const [replayEvent, setReplayEvent] = useState<EventDetail | null>(null);
  const [replayOpen, setReplayOpen] = useState(false);
  const loadEvent = useLoadEventForReplay(delivery);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const replayButton = useRef<HTMLButtonElement>(null);
  // Cancel disappears after a successful cancel, possibly after the dialog has closed.
  const cancelled = useRef(false);

  function replay() {
    loadEvent.mutate(undefined, {
      onSuccess: (event) => {
        setReplayEvent(event);
        setReplayOpen(true);
      },
    });
  }

  const replayAction = (
    <WriteButton
      ref={replayButton}
      size="sm"
      variant={variant === "page" ? "default" : "outline"}
      disabled={loadEvent.isPending}
      onClick={replay}
    >
      <RotateCw aria-hidden="true" />
      {loadEvent.isPending ? "Loading event…" : "Replay event"}
    </WriteButton>
  );

  const header = (
    <DeliveryHeader
      delivery={delivery}
      status={deliveryDisplayStatus(delivery, destination)}
      actions={variant === "page" ? replayAction : sheetActions}
    />
  );
  const meta = (
    <DeliveryMeta delivery={delivery} destination={name} columns={variant === "page" ? 3 : 2} />
  );
  const banner = (
    <DeliveryBanner
      delivery={delivery}
      notice={deliveryNotice(delivery, destination)}
      onCancel={() => setCancelOpen(true)}
      cancelRef={cancelButton}
    />
  );
  const timeline = (
    <AttemptTimeline
      attempts={attempts.data?.items}
      error={attempts.error}
      onRetry={() => void attempts.refetch()}
      deliveryStatus={delivery.status}
    />
  );
  const footer = <DeliveryFooter line={footerText(delivery, destination)} />;

  const dialogs = (
    <>
      <CancelDeliveryDialog
        delivery={delivery}
        destinationName={name.label}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onCancelled={() => (cancelled.current = true)}
        onRestoreFocus={() => {
          const stillThere = cancelled.current ? null : cancelButton.current;
          (stillThere ?? replayButton.current)?.focus();
        }}
      />
      {replayEvent ? (
        <ReplayDialog
          event={replayEvent}
          fromDelivery={{ id: delivery.id, destinationId: delivery.destination_id }}
          open={replayOpen}
          onOpenChange={setReplayOpen}
          returnFocusRef={replayButton}
        />
      ) : null}
    </>
  );

  if (variant === "page") {
    return (
      <div className={PAGE}>
        <h1 className="sr-only">Delivery {delivery.id}</h1>
        {header}
        {meta}
        {banner}
        <SectionCard title="Attempts">{timeline}</SectionCard>
        {footer}
        {dialogs}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex max-h-[60%] shrink-0 flex-col gap-2.5 overflow-auto border-b border-border px-4 py-3.5">
        {header}
        {meta}
        {banner}
      </div>
      <div className="min-h-24 flex-1 overflow-auto px-4 py-4">
        <h3 className="mb-2.5 text-label tracking-wider text-fg-muted uppercase">Attempts</h3>
        {timeline}
      </div>
      <div className="flex items-center gap-2.5 border-t border-border px-4 py-3">
        {footer}
        {replayAction}
      </div>
      {dialogs}
    </div>
  );
}

interface DeliveryDetailProps {
  id: string;
  variant: Variant;
  /** The sheet's own controls (open full page, close). */
  sheetActions?: ReactNode;
}

/** One delivery, as a full page or inside the side sheet. Key it by `id`. */
export function DeliveryDetail({ id, variant, sheetActions }: DeliveryDetailProps) {
  const detail = useDelivery(id);
  const attempts = useDeliveryAttempts(detail.data);
  const index = useResourceIndex();
  // "Paused" must not rest on an index that can be minutes old.
  useProjectDestinations(index.destinations.get(detail.data?.destination_id ?? "")?.projectId, {
    fresh: true,
  });

  const { reportUpdated } = useLive();
  const { dataUpdatedAt } = detail;
  useEffect(() => reportUpdated(dataUpdatedAt), [dataUpdatedAt, reportUpdated]);

  const frame = { variant, sheetActions };
  const back = variant === "page" ? <BackToDeliveries /> : undefined;

  if (!isUuid(id)) {
    return (
      <StateFrame {...frame}>
        <EmptyState
          icon={SearchX}
          title="Delivery not found"
          heading={variant === "page"}
          description={
            <>
              <p className="font-mono text-xs break-all">{id}</p>
              <p>That is not a valid delivery id.</p>
            </>
          }
          action={back}
        />
      </StateFrame>
    );
  }

  // A 404 wins over the data loaded earlier: the delivery was swept while it was open.
  const swept = [detail.error, attempts.error].some((e) => isApiError(e) && e.status === 404);
  if (swept) {
    return (
      <StateFrame {...frame}>
        <NotFoundState resource="delivery" id={id} action={back} heading={variant === "page"} />
      </StateFrame>
    );
  }

  if (!detail.data) {
    return (
      <StateFrame {...frame}>
        {detail.isError ? (
          <ErrorState
            title="Could not load delivery"
            heading={variant === "page"}
            detail={errorMessage(detail.error)}
            requestId={(isApiError(detail.error) && detail.error.requestId) || undefined}
            onRetry={() => void detail.refetch()}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <SkeletonLines lines={1} className="w-72 max-w-full" />
            <SkeletonCard />
            <SkeletonCard className="h-64" />
          </div>
        )}
      </StateFrame>
    );
  }

  return (
    <DeliveryContent
      delivery={detail.data}
      attempts={attempts}
      variant={variant}
      sheetActions={sheetActions}
    />
  );
}
