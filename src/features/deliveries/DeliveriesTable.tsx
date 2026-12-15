import { Ban, RotateCw } from "lucide-react";
import { Link } from "react-router";
import { resolveName, useResourceIndex } from "@/api/hooks/use-resource-index";
import type { components } from "@/api/schema";
import { CopyButton } from "@/components/common/CopyButton";
import { ErrorCodeChip } from "@/components/common/ErrorCodeChip";
import { ReplayTag } from "@/components/common/ReplayTag";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Timestamp } from "@/components/common/Timestamp";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WriteButton } from "@/features/session/write-access";
import { EMPTY_VALUE, shortId } from "@/lib/format";
import { canCancel, deliveryDisplayStatus, getStatusMeta } from "@/lib/status";
import { cn } from "@/lib/utils";
import { DeliveryTimingCell } from "./DeliveryTimingCell";

type Delivery = components["schemas"]["DeliveryRead"];

const COLUMNS = [
  "Status",
  "Destination",
  "Event",
  "Tries",
  "Last error",
  "Next / done",
  "Created",
  "Actions",
];

const CELL = "px-1.5 py-2 first:pl-3.5 last:pr-3.5";
const MONO = "font-mono text-xs";
/** Above the layer of the row's main control, so it keeps its own behaviour. */
const ABOVE = "relative z-10";

interface DeliveriesTableProps {
  deliveries: readonly Delivery[];
  highlighted: ReadonlySet<string>;
  /** The delivery whose event is being loaded for a replay. */
  replayingId: string | null;
  onOpen: (deliveryId: string) => void;
  onCancel: (delivery: Delivery, button: HTMLElement) => void;
  onReplay: (delivery: Delivery, button: HTMLElement) => void;
}

export function DeliveriesTable({
  deliveries,
  highlighted,
  replayingId,
  onOpen,
  onCancel,
  onReplay,
}: DeliveriesTableProps) {
  const index = useResourceIndex();

  return (
    <Table className="text-ui">
      <TableHeader>
        <TableRow className="bg-surface-raised hover:bg-surface-raised">
          {COLUMNS.map((column) => (
            <TableHead
              key={column}
              className={cn(
                CELL,
                "h-8 text-label font-normal tracking-wider text-fg-muted uppercase",
                column === "Actions" && "text-right",
              )}
            >
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {deliveries.map((delivery) => {
          const isNew = highlighted.has(delivery.id);
          const destination = index.destinations.get(delivery.destination_id);
          const name = resolveName(index.destinations, delivery.destination_id).label;
          const display = deliveryDisplayStatus(delivery, destination);
          const event = shortId(delivery.event_id);
          const busy = replayingId === delivery.id;
          return (
            <TableRow
              key={delivery.id}
              data-new={isNew || undefined}
              className={cn(
                "relative border-border-subtle hover:bg-surface-hover",
                isNew && "bg-row-new motion-safe:animate-wo-row-new",
              )}
            >
              <TableCell className={cn(CELL, isNew && "shadow-[inset_2px_0_0_var(--wo-accent)]")}>
                <StatusBadge kind="delivery" value={display} />
              </TableCell>
              <TableCell className={CELL}>
                <span className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Open delivery to ${name}, ${getStatusMeta("delivery", display).label}`}
                    onClick={() => onOpen(delivery.id)}
                    className="max-w-56 cursor-pointer truncate rounded-xs text-left font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                  >
                    {name}
                  </button>
                  {delivery.is_replay ? <ReplayTag /> : null}
                </span>
              </TableCell>
              <TableCell className={CELL}>
                <span className={cn(ABOVE, "inline-flex items-center gap-0.5", MONO)}>
                  <Link
                    to={`/events/${delivery.event_id}`}
                    aria-label={`Event ${event}`}
                    className="rounded-xs underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {event}
                  </Link>
                  <CopyButton value={delivery.event_id} label={`Copy event id ${event}`} />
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
              <TableCell className={cn(CELL, "text-xs text-fg-secondary")}>
                <span className={ABOVE}>
                  <DeliveryTimingCell delivery={delivery} destination={destination} />
                </span>
              </TableCell>
              <TableCell className={cn(CELL, "text-fg-muted")}>
                <span className={ABOVE}>
                  <Timestamp value={delivery.created_at} />
                </span>
              </TableCell>
              <TableCell className={cn(CELL, "text-right")}>
                <span className={cn(ABOVE, "inline-flex justify-end gap-1.5")}>
                  {canCancel(delivery.status) ? (
                    <WriteButton
                      variant="ghost"
                      size="xs"
                      aria-label={`Cancel delivery to ${name}`}
                      onClick={(e) => onCancel(delivery, e.currentTarget)}
                    >
                      <Ban aria-hidden="true" />
                      Cancel
                    </WriteButton>
                  ) : null}
                  <WriteButton
                    variant="outline"
                    size="xs"
                    data-replay={delivery.id}
                    aria-label={`Replay event ${event}`}
                    // Not `disabled`, which would drop the focus; the handler ignores clicks.
                    aria-disabled={replayingId !== null || undefined}
                    aria-busy={busy || undefined}
                    className="aria-disabled:opacity-50"
                    onClick={(e) => onReplay(delivery, e.currentTarget)}
                  >
                    <RotateCw
                      aria-hidden="true"
                      className={cn(busy && "motion-safe:animate-spin")}
                    />
                    Replay
                  </WriteButton>
                </span>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
