import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCount, formatUtcDay, formatUtcHour } from "@/lib/format";
import { DELIVERY_STATUSES, getStatusMeta } from "@/lib/status";
import type { ChartDatum } from "./chart-data";
import type { StatsBucket } from "./filters";
import { EVENTS_LABEL } from "./series";

const COLUMNS = [
  { key: "events", label: EVENTS_LABEL },
  ...DELIVERY_STATUSES.map((key) => ({ key, label: getStatusMeta("delivery", key).label })),
  { key: "total", label: "Total" },
] as const;

/** The text alternative to the chart: the same buckets with all their numbers. */
export function BucketTable({
  data,
  bucket,
}: {
  data: readonly ChartDatum[];
  bucket: StatsBucket;
}) {
  return (
    <div
      role="region"
      aria-label="Deliveries by bucket"
      tabIndex={0}
      className="max-h-[220px] overflow-y-auto rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Start (UTC)</TableHead>
            {COLUMNS.map(({ key, label }) => (
              <TableHead key={key} scope="col" className="text-right">
                {label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="font-mono">
          {data.map((datum) => (
            <TableRow key={datum.start}>
              <TableHead scope="row" className="h-auto py-1 font-normal">
                {formatUtcDay(datum.start)}
                {bucket === "hour" ? ` ${formatUtcHour(datum.start)}` : ""}
                {datum.partial ? " · partial" : ""}
              </TableHead>
              {COLUMNS.map(({ key }) => (
                <TableCell key={key} className="py-1 text-right">
                  {formatCount(datum[key])}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
