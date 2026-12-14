import type { components } from "@/api/schema";
import { formatCount, formatDuration, formatPercent } from "@/lib/format";
import type { FilterTarget } from "./filters";

export interface Kpi {
  id: "events" | "success_rate" | "dead_letters" | "open" | "retries" | "latency";
  label: string;
  value: string;
  detail?: string;
  /** What assistive technology reads instead of an abbreviated `detail`. */
  detailText?: string;
  /** Colour means status: only dead letters above zero are coloured. */
  tone?: "dead";
}

export function toKpis(
  overview: components["schemas"]["StatsOverview"],
  target?: FilterTarget,
): Kpi[] {
  const { by_status, success_rate } = overview.deliveries;
  const { total, retries, latency_ms } = overview.attempts;
  const { pending, processing, retry_scheduled, dead_letter } = by_status;
  const [p, c, r] = [pending, processing, retry_scheduled].map(formatCount);
  const attempts = `of ${formatCount(total)} ${total === 1 ? "attempt" : "attempts"}`;
  const p95 = formatDuration(latency_ms.p95);
  const samples = formatCount(latency_ms.sample_count);

  return [
    {
      id: "events",
      label: "Events received",
      value: formatCount(overview.events_received),
      detail: target?.kind === "destination" ? "routed to it" : undefined,
    },
    {
      id: "success_rate",
      label: "Success rate",
      value: formatPercent(success_rate),
      detail: "of finished deliveries",
    },
    {
      id: "dead_letters",
      label: "Dead letters",
      value: formatCount(dead_letter),
      detail: "in window",
      tone: dead_letter > 0 ? "dead" : undefined,
    },
    {
      id: "open",
      label: "Open deliveries",
      value: formatCount(pending + processing + retry_scheduled),
      detail: `${p} pend · ${c} proc · ${r} retry`,
      detailText: `${p} pending, ${c} processing, ${r} retry scheduled`,
    },
    {
      id: "retries",
      label: "Retries",
      value: formatCount(retries),
      detail: total === 0 ? "no attempts" : `${attempts} · ${formatPercent(retries / total)}`,
    },
    {
      id: "latency",
      label: "Latency",
      value: formatDuration(latency_ms.avg),
      detail: `p95 ${p95} · n=${samples}`,
      detailText: `95th percentile ${latency_ms.p95 === null ? "unknown" : p95}, ${samples} samples`,
    },
  ];
}
