import type { components } from "@/api/schema";
import { formatUtcDay, formatUtcHour } from "@/lib/format";
import type { StatsBucket } from "./filters";

type Timeseries = components["schemas"]["StatsTimeseries"];
type StatusCounts = components["schemas"]["DeliveryStatusCounts"];

export interface ChartDatum extends StatusCounts {
  start: string;
  events: number;
  total: number;
  /** The total minus the three named series, so a status added later is still counted. */
  other: number;
  /** The window covers only part of this bucket. */
  partial: boolean;
}

const BUCKET_MS: Record<StatsBucket, number> = { hour: 3_600_000, day: 86_400_000 };

export function toChartData({ from, to, bucket, buckets }: Timeseries): ChartDatum[] {
  const windowStart = Date.parse(from);
  const windowEnd = Date.parse(to);
  return buckets.map(({ start, events_received, deliveries }) => {
    const { succeeded, retry_scheduled, dead_letter } = deliveries.by_status;
    const begins = Date.parse(start);
    return {
      ...deliveries.by_status,
      start,
      events: events_received,
      total: deliveries.total,
      other: deliveries.total - succeeded - retry_scheduled - dead_letter,
      // By bounds, not position: a window can end exactly on one.
      partial: begins < windowStart || begins + BUCKET_MS[bucket] > windowEnd,
    };
  });
}

export function hasActivity(data: readonly ChartDatum[]): boolean {
  return data.some((d) => d.events > 0 || d.total > 0);
}

export interface ChartTick {
  start: string;
  label: string;
}

/**
 * The first and last bucket, and regular UTC marks between them: hours divisible by 3 up to
 * 48 hourly buckets, midnights above that, every day for daily ones. Marks too close to an
 * end are left out, so labels don't overlap.
 */
export function chartTicks(data: readonly ChartDatum[], bucket: StatsBucket): ChartTick[] {
  const dated = bucket === "day" || data.length > 48;
  const last = data.length - 1;
  // Share of the axis an end label needs; "· partial" makes it wider.
  const clearance = (end: ChartDatum) =>
    bucket === "day" ? 0 : Math.ceil(data.length * (end.partial ? 0.15 : 0.08));

  return data.flatMap((datum, index) => {
    const isEnd = index === 0 || index === last;
    if (!isEnd) {
      const hour = new Date(datum.start).getUTCHours();
      const regular = bucket === "day" || (dated ? hour === 0 : hour % 3 === 0);
      if (!regular) return [];
      if (index < clearance(data[0]!) || last - index < clearance(data[last]!)) return [];
    }
    const text = dated ? formatUtcDay(datum.start) : formatUtcHour(datum.start);
    return [{ start: datum.start, label: isEnd && datum.partial ? `${text} · partial` : text }];
  });
}
