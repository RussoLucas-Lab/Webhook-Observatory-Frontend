import { useEffect } from "react";
import { Link } from "react-router";
import { isApiError } from "@/api/errors";
import { useBlockQuery } from "@/api/hooks/use-block-query";
import { useEndpointRecentEvents } from "@/api/hooks/use-endpoints";
import type { components } from "@/api/schema";
import { ErrorState } from "@/components/common/ErrorState";
import { RecoveredMarker } from "@/components/common/RecoveredMarker";
import { SectionCard } from "@/components/common/SectionCard";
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
import { useLive } from "@/features/live/live-context";
import { EMPTY_VALUE, formatBytes, shortId } from "@/lib/format";
import { cn } from "@/lib/utils";

const COLUMNS = ["Received", "Delivery", "External id", "Size"];

function EventsRows({ events }: { events: components["schemas"]["EventSummary"][] }) {
  return (
    <Table className="text-ui">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          {COLUMNS.map((column) => (
            <TableHead key={column} className={cn(HEAD, column === "Size" && "text-right")}>
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <TableRow key={event.id} className={ROW}>
            <TableCell className={cn(CELL, "text-fg-secondary")}>
              <Link
                to={`/events/${event.id}`}
                aria-label={`Event ${shortId(event.id)}`}
                className="rounded-xs outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
              >
                <Timestamp value={event.received_at} className="relative z-10" />
              </Link>
            </TableCell>
            <TableCell className={CELL}>
              <span className="flex items-center gap-2">
                <StatusBadge kind="event" value={event.delivery_summary.overall_status} />
                <RecoveredMarker summary={event.delivery_summary} />
              </span>
            </TableCell>
            <TableCell className={cn(CELL, MONO, "w-full max-w-0 truncate text-fg-secondary")}>
              {event.external_event_id ?? EMPTY_VALUE}
            </TableCell>
            <TableCell className={cn(CELL, MONO, "text-right text-fg-muted")}>
              {formatBytes(event.body_size)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function RecentEvents({ endpointId }: { endpointId: string }) {
  const query = useEndpointRecentEvents(endpointId);
  const { data, error, retry } = useBlockQuery(query, endpointId);
  const { reportUpdated } = useLive();
  const { dataUpdatedAt } = query;
  useEffect(() => reportUpdated(dataUpdatedAt), [dataUpdatedAt, reportUpdated]);

  function content() {
    if (error) {
      const problem = isApiError(error) ? error : null;
      return (
        <ErrorState
          title="Could not load events"
          detail={problem?.detail ?? error.message}
          requestId={problem?.requestId ?? undefined}
          onRetry={retry}
        />
      );
    }
    if (!data) return <SkeletonTable rows={3} columns={COLUMNS.length} />;
    if (data.items.length === 0) {
      return (
        <p className="py-4 text-center text-fg-muted">
          No events yet. They appear here when a webhook is sent to the ingest URL.
        </p>
      );
    }
    return (
      // The table runs to the card's edges, as in the design.
      <div className="-mx-3.5 -my-3">
        <EventsRows events={data.items} />
      </div>
    );
  }

  return (
    <SectionCard
      title="Recent events"
      actions={
        <Link to={`/events?endpoint_id=${endpointId}`} className="text-xs hover:underline">
          All events →
        </Link>
      }
    >
      {content()}
    </SectionCard>
  );
}
