import { useEffect, type Ref } from "react";
import { Link, useSearchParams } from "react-router";
import { isApiError } from "@/api/errors";
import { useBlockQuery } from "@/api/hooks/use-block-query";
import { useDeadLetterCount } from "@/api/hooks/use-dead-letter-count";
import { useDestinationDeliveries, type Destination } from "@/api/hooks/use-destinations";
import type { components } from "@/api/schema";
import { errorMessage } from "@/api/toast";
import { ErrorCodeChip } from "@/components/common/ErrorCodeChip";
import { ErrorState } from "@/components/common/ErrorState";
import { ReplayTag } from "@/components/common/ReplayTag";
import { SkeletonTable } from "@/components/common/Skeletons";
import { StatusBadge } from "@/components/common/StatusBadge";
import { CELL, HEAD, HEAD_ROW, MONO, ROW } from "@/components/common/table-classes";
import { Timestamp } from "@/components/common/Timestamp";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DeliveriesTabs } from "@/features/deliveries/DeliveriesTabs";
import { emptyCopy } from "@/features/deliveries/empty-copy";
import { useLive } from "@/features/live/live-context";
import { EMPTY_VALUE, shortId } from "@/lib/format";
import {
  DELIVERY_STATUSES,
  deliveryDisplayStatus,
  getStatusMeta,
  type DeliveryStatus,
} from "@/lib/status";
import { cn } from "@/lib/utils";

const COLUMNS = ["Status", "Event", "Tries", "Last error", "Created"];
const PARAM = "status";

interface RowsProps {
  deliveries: components["schemas"]["DeliveryRead"][];
  destination: Destination;
  onOpen: (deliveryId: string) => void;
}

function Rows({ deliveries, destination, onOpen }: RowsProps) {
  return (
    <Table className="text-ui">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          {COLUMNS.map((column) => (
            <TableHead key={column} className={HEAD}>
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {deliveries.map((delivery) => {
          // From the loaded destination, so it is right as soon as the switch answers.
          const display = deliveryDisplayStatus(delivery, destination);
          const event = shortId(delivery.event_id);
          return (
            <TableRow key={delivery.id} className={ROW}>
              <TableCell className={CELL}>
                <button
                  type="button"
                  aria-label={`Open delivery ${shortId(delivery.id)}, ${getStatusMeta("delivery", display).label}`}
                  onClick={() => onOpen(delivery.id)}
                  className="cursor-pointer rounded-xs outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                >
                  <StatusBadge kind="delivery" value={display} />
                </button>
              </TableCell>
              <TableCell className={CELL}>
                <span className={cn("relative z-10 inline-flex items-center gap-2", MONO)}>
                  <Link
                    to={`/events/${delivery.event_id}`}
                    aria-label={`Event ${event}`}
                    className="rounded-xs underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {event}
                  </Link>
                  {delivery.is_replay ? <ReplayTag /> : null}
                </span>
              </TableCell>
              <TableCell className={cn(CELL, MONO, "text-fg-secondary")}>
                {delivery.attempt_count} / {delivery.max_attempts}
              </TableCell>
              <TableCell className={CELL}>
                {delivery.last_error_code ? (
                  <ErrorCodeChip code={delivery.last_error_code} />
                ) : (
                  <span className="text-fg-muted">{EMPTY_VALUE}</span>
                )}
              </TableCell>
              <TableCell className={cn(CELL, "text-fg-muted")}>
                <Timestamp value={delivery.created_at} className="relative z-10" />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

interface DestinationDeliveriesProps {
  destination: Destination;
  onOpen: (deliveryId: string) => void;
  /** The selected tab, where the focus goes when the opened row is gone. */
  selectedRef: Ref<HTMLButtonElement>;
}

export function DestinationDeliveries({
  destination,
  onOpen,
  selectedRef,
}: DestinationDeliveriesProps) {
  const [params, setParams] = useSearchParams();
  const status = DELIVERY_STATUSES.find((value) => value === params.get(PARAM));
  const deadLetterCount = useDeadLetterCount({ destinationId: destination.id });
  const query = useDestinationDeliveries(destination.id, status);
  const { data, error, retry } = useBlockQuery(query, status ?? "all");
  const { reportUpdated } = useLive();
  const { dataUpdatedAt } = query;
  useEffect(() => reportUpdated(dataUpdatedAt), [dataUpdatedAt, reportUpdated]);

  function select(next: DeliveryStatus | undefined) {
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev);
        if (next) updated.set(PARAM, next);
        else updated.delete(PARAM);
        return updated;
      },
      { replace: true },
    );
  }

  const all = new URLSearchParams({ destination_id: destination.id });
  if (status) all.set(PARAM, status);

  function content() {
    if (error) {
      return (
        <ErrorState
          title="Could not load deliveries"
          detail={errorMessage(error)}
          requestId={(isApiError(error) && error.requestId) || undefined}
          onRetry={retry}
        />
      );
    }
    if (!data) return <SkeletonTable rows={5} columns={COLUMNS.length} className="p-3.5" />;
    if (data.items.length === 0) {
      const copy = status
        ? emptyCopy(status)
        : {
            title: "No deliveries yet",
            description:
              "They are created when an event reaches an endpoint linked to this destination.",
          };
      return (
        <div className="px-3.5 py-8 text-center">
          <p className="font-semibold">{copy.title}</p>
          {copy.description ? (
            <p className="mt-1 text-xs text-fg-muted">{copy.description}</p>
          ) : null}
        </div>
      );
    }
    return <Rows deliveries={data.items} destination={destination} onOpen={onOpen} />;
  }

  return (
    <section aria-labelledby="deliveries-title" className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="deliveries-title" className="min-w-0 font-semibold break-words">
          Deliveries to {destination.name}
        </h2>
        <Link to={`/deliveries?${all}`} className="text-xs hover:underline">
          All deliveries →
        </Link>
      </div>
      <DeliveriesTabs
        status={status}
        onSelect={select}
        deadLetterCount={deadLetterCount}
        selectedRef={selectedRef}
      >
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          {content()}
        </div>
      </DeliveriesTabs>
    </section>
  );
}
