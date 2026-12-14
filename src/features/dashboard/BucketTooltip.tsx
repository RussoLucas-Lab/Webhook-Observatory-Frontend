import { formatCount, formatUtcDay, formatUtcHour } from "@/lib/format";
import { DELIVERY_STATUSES, getStatusMeta } from "@/lib/status";
import type { ChartDatum } from "./chart-data";
import type { StatsBucket } from "./filters";
import { EVENTS_LABEL } from "./series";

/** Always mounted, so screen readers notice when its content changes. */
export function BucketTooltip({
  datum,
  bucket,
}: {
  datum: ChartDatum | undefined;
  bucket: StatsBucket;
}) {
  return (
    <div role="status" aria-live="polite">
      {datum ? (
        <div className="rounded-md border border-border-strong bg-popover px-2.5 py-2 text-xs shadow-md">
          <p className="font-mono">
            {formatUtcDay(datum.start)}
            {bucket === "hour" ? ` ${formatUtcHour(datum.start)}` : ""} UTC
            {datum.partial ? " · partial" : ""}
          </p>
          <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-4">
            {[
              [EVENTS_LABEL, datum.events] as const,
              ["Deliveries", datum.total] as const,
              ...DELIVERY_STATUSES.map(
                (status) => [getStatusMeta("delivery", status).label, datum[status]] as const,
              ),
            ].map(([term, count]) => (
              <div key={term} className="contents">
                <dt className="text-fg-muted">{term}</dt>
                <dd className="text-right font-mono">{formatCount(count)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
