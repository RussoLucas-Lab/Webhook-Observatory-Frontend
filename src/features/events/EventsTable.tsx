import { useState } from "react";
import { Link } from "react-router";
import { resolveName, useResourceIndex } from "@/api/hooks/use-resource-index";
import type { components } from "@/api/schema";
import { DeliveryRatio } from "@/components/common/DeliveryRatio";
import { RecoveredMarker } from "@/components/common/RecoveredMarker";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useNow } from "@/hooks/use-now";
import { EMPTY_VALUE, formatBytes, formatRelative, formatUtc, shortId } from "@/lib/format";
import { cn } from "@/lib/utils";

type EventSummary = components["schemas"]["EventSummary"];

const COLUMNS = [
  "Received",
  "Delivery",
  "Endpoint",
  "External id",
  "Content type",
  "Size",
  "Source IP",
];

const CELL = "px-1.5 py-2 first:pl-3.5 last:pr-3.5";
const MONO = "font-mono text-xs";

/**
 * The row's only focus stop: its `after` layer covers the whole row. The tooltip is
 * controlled so that it follows the time text and keyboard focus, not row hover.
 */
function RowLink({ event }: { event: EventSummary }) {
  const now = useNow(15_000);
  const [open, setOpen] = useState(false);
  const received = formatRelative(event.received_at, now);

  return (
    <Tooltip open={open}>
      <TooltipTrigger asChild>
        <Link
          to={`/events/${event.id}`}
          aria-label={`Event ${shortId(event.id)}, received ${received}`}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="rounded-xs outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
        >
          <time
            dateTime={event.received_at}
            onPointerEnter={() => setOpen(true)}
            onPointerLeave={() => setOpen(false)}
            className="relative z-10 whitespace-nowrap"
          >
            {received}
          </time>
        </Link>
      </TooltipTrigger>
      <TooltipContent className="font-mono">{formatUtc(event.received_at)}</TooltipContent>
    </Tooltip>
  );
}

interface EventsTableProps {
  events: readonly EventSummary[];
  highlighted: ReadonlySet<string>;
}

export function EventsTable({ events, highlighted }: EventsTableProps) {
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
                column === "Size" && "text-right",
              )}
            >
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => {
          const isNew = highlighted.has(event.id);
          const project = index.projects.get(event.project_id);
          return (
            <TableRow
              key={event.id}
              data-new={isNew || undefined}
              className={cn(
                "relative border-border-subtle hover:bg-surface-hover",
                isNew && "bg-row-new motion-safe:animate-wo-row-new",
              )}
            >
              <TableCell
                className={cn(
                  CELL,
                  "text-fg-secondary",
                  isNew && "shadow-[inset_2px_0_0_var(--wo-accent)]",
                )}
              >
                <RowLink event={event} />
              </TableCell>
              <TableCell className={CELL}>
                <span className="flex items-center gap-2">
                  <StatusBadge kind="event" value={event.delivery_summary.overall_status} />
                  <DeliveryRatio summary={event.delivery_summary} className="text-fg-muted" />
                  <RecoveredMarker summary={event.delivery_summary} />
                </span>
              </TableCell>
              <TableCell className={CELL}>
                {/* Above the row layer so the project tooltip works; still opens the event. */}
                <Link
                  to={`/events/${event.id}`}
                  tabIndex={-1}
                  title={project ? `Project: ${project}` : undefined}
                  className="relative z-10"
                >
                  {resolveName(index.endpoints, event.endpoint_id).label}
                </Link>
              </TableCell>
              <TableCell className={cn(CELL, MONO, "max-w-56 truncate text-fg-secondary")}>
                {event.external_event_id ?? EMPTY_VALUE}
              </TableCell>
              <TableCell className={cn(CELL, MONO, "max-w-56 truncate text-fg-muted")}>
                {event.content_type ?? EMPTY_VALUE}
              </TableCell>
              <TableCell className={cn(CELL, MONO, "text-right text-fg-secondary")}>
                {formatBytes(event.body_size)}
              </TableCell>
              <TableCell className={cn(CELL, MONO, "text-fg-muted")}>
                {event.source_ip ?? EMPTY_VALUE}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
