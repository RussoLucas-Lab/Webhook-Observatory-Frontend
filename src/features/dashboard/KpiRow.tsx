import type { Block } from "@/api/hooks/use-block-query";
import type { components } from "@/api/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { BlockError } from "./BlockError";
import type { FilterTarget } from "./filters";
import { toKpis } from "./kpis";

const GRID =
  "grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border @5xl:grid-cols-6";
const TILE = "min-w-0 bg-surface px-3 py-2.5";
const BAR = "bg-surface-selected motion-reduce:animate-none";

interface KpiRowProps {
  block: Block<components["schemas"]["StatsOverview"]>;
  target: FilterTarget | undefined;
}

export function KpiRow({ block, target }: KpiRowProps) {
  const { data, error, isPrevious, retry } = block;

  if (error) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <BlockError title="Could not load the KPIs" error={error} onRetry={retry} />
      </div>
    );
  }

  if (!data) {
    return (
      <div role="status" className="@container">
        <span className="sr-only">Loading KPIs</span>
        <div aria-hidden="true" className={GRID}>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={cn(TILE, "flex flex-col gap-2")}>
              <Skeleton className={cn("h-3 w-2/3", BAR)} />
              <Skeleton className={cn("h-7 w-1/2", BAR)} />
              <Skeleton className={cn("h-3 w-3/4", BAR)} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Key figures"
      aria-busy={isPrevious}
      className={cn("@container", isPrevious && "opacity-50")}
    >
      <dl className={GRID}>
        {toKpis(data, target).map((kpi) => (
          <div key={kpi.id} className={TILE}>
            <dt className="text-label tracking-wider text-fg-muted uppercase">{kpi.label}</dt>
            <dd>
              <span
                className={cn(
                  "my-0.5 block font-mono text-kpi font-semibold tracking-tight",
                  kpi.tone === "dead" && "text-status-dead",
                )}
              >
                {kpi.value}
              </span>
              {kpi.detail ? (
                <span className="block font-mono text-badge tracking-tight text-fg-faint">
                  {kpi.detailText ? (
                    <>
                      <span aria-hidden="true">{kpi.detail}</span>
                      <span className="sr-only">{kpi.detailText}</span>
                    </>
                  ) : (
                    kpi.detail
                  )}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
