import { useState } from "react";
import type { Block } from "@/api/hooks/use-block-query";
import type { components } from "@/api/schema";
import { EmptyState } from "@/components/common/EmptyState";
import { SectionCard } from "@/components/common/SectionCard";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Skeleton } from "@/components/ui/skeleton";
import { statusToneVar } from "@/lib/status";
import { cn } from "@/lib/utils";
import { BlockError } from "./BlockError";
import { BucketTable } from "./BucketTable";
import { hasActivity, toChartData } from "./chart-data";
import { DeliveriesChart } from "./DeliveriesChart";
import { EVENTS_COLOUR, EVENTS_LABEL, STACK } from "./series";

const VIEWS = [
  { value: "chart", label: "Chart" },
  { value: "table", label: "Table" },
] as const;

function Legend() {
  return (
    <ul aria-label="Legend" className="mb-2 flex flex-wrap gap-x-3.5 gap-y-1 text-badge">
      {STACK.map(({ key, label, icon: Icon, tone }) => (
        <li key={key} className="flex items-center gap-1.5 text-fg-muted">
          {Icon ? (
            <Icon aria-hidden="true" className="size-3" style={{ color: statusToneVar(tone) }} />
          ) : (
            <span
              aria-hidden="true"
              className="size-2 rounded-xs"
              style={{ background: statusToneVar(tone) }}
            />
          )}
          {label}
        </li>
      ))}
      <li className="flex items-center gap-1.5 text-fg-muted">
        <span aria-hidden="true" className="h-0.5 w-3" style={{ background: EVENTS_COLOUR }} />
        {EVENTS_LABEL}
      </li>
    </ul>
  );
}

export function DeliveriesChartCard({
  block,
}: {
  block: Block<components["schemas"]["StatsTimeseries"]>;
}) {
  // Not kept in the URL: it changes how the data is shown, not what is shown.
  const [view, setView] = useState<(typeof VIEWS)[number]["value"]>("chart");
  const { data, error, isPrevious, retry } = block;
  // Described by the response, so the text never names data that isn't there yet.
  const title = data ? `Deliveries per ${data.bucket} · UTC` : "Deliveries · UTC";

  function content() {
    if (error) return <BlockError title="Could not load the chart" error={error} onRetry={retry} />;
    if (!data) {
      return (
        <div role="status">
          <span className="sr-only">Loading chart</span>
          <Skeleton
            aria-hidden="true"
            className="h-[220px] w-full bg-surface-selected motion-reduce:animate-none"
          />
        </div>
      );
    }

    const points = toChartData(data);
    function body() {
      if (!hasActivity(points)) {
        return (
          <EmptyState title="No activity in this window" className="h-[220px] justify-center" />
        );
      }
      if (view === "table") return <BucketTable data={points} bucket={data!.bucket} />;
      return (
        <>
          <Legend />
          <DeliveriesChart data={points} bucket={data!.bucket} label={title} />
        </>
      );
    }

    return (
      <>
        {body()}
        <p className="mt-2 text-badge text-fg-faint">
          Deliveries are counted by their current status, in the bucket where they were created, so
          recent buckets change while retries run. Faded bars are partial buckets. “Other” is
          pending, processing and cancelled.
        </p>
      </>
    );
  }

  return (
    <SectionCard
      title={title}
      actions={
        <SegmentedControl
          aria-label="Chart view"
          value={view}
          options={VIEWS}
          onValueChange={setView}
        />
      }
    >
      <div aria-busy={isPrevious} className={cn(isPrevious && "opacity-50")}>
        {content()}
      </div>
    </SectionCard>
  );
}
