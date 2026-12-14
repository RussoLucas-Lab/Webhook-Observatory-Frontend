import { useEffect, useRef, type RefObject } from "react";
import { useBlockQuery } from "@/api/hooks/use-block-query";
import { useStatsOverview, useStatsTimeseries } from "@/api/hooks/use-stats";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { DeliverySheet } from "@/features/deliveries/detail/DeliverySheet";
import { useDeliverySheet } from "@/features/deliveries/detail/use-delivery-sheet";
import { useLive } from "@/features/live/live-context";
import { AttentionPanel } from "./AttentionPanel";
import { DashboardControls } from "./DashboardControls";
import { DeliveriesChartCard } from "./DeliveriesChartCard";
import { toApiFilter, type DashboardFilters } from "./filters";
import { KpiRow } from "./KpiRow";
import { useDashboardFilters } from "./use-dashboard-filters";
import { useFilterTarget } from "./use-filter-target";

interface BlocksProps {
  filters: DashboardFilters;
  viewAllRef: RefObject<HTMLAnchorElement | null>;
  onOpen: (deliveryId: string) => void;
}

/** The three blocks, each loading and failing on its own. */
function DashboardBlocks({ filters, viewAllRef, onOpen }: BlocksProps) {
  const { window, bucket, target } = filters;
  const apiFilter = toApiFilter(target);
  const overview = useStatsOverview(window, apiFilter);
  const series = useStatsTimeseries(window, bucket, apiFilter);
  const key = `${window} ${target?.id ?? ""}`;
  const kpis = useBlockQuery(overview, key);
  const chart = useBlockQuery(series, `${key} ${bucket}`);

  // The older of the two, so "updated Ns ago" never claims more than the screen shows.
  const { reportUpdated } = useLive();
  const updatedAt = Math.min(overview.dataUpdatedAt, series.dataUpdatedAt);
  useEffect(() => reportUpdated(updatedAt), [updatedAt, reportUpdated]);

  return (
    <>
      <KpiRow block={kpis} target={target} />
      <DeliveriesChartCard block={chart} />
      <AttentionPanel
        target={target}
        window={window}
        count={kpis.isPrevious ? undefined : kpis.data?.deliveries.by_status.dead_letter}
        viewAllRef={viewAllRef}
        onOpen={onOpen}
      />
    </>
  );
}

export default function DashboardPage() {
  const { filters, setFilters } = useDashboardFilters();
  const target = useFilterTarget(filters.target);
  const sheet = useDeliverySheet();
  const viewAll = useRef<HTMLAnchorElement>(null);

  return (
    <div className="flex flex-col gap-3.5 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h1 className="text-title font-semibold">Dashboard</h1>
        <DashboardControls filters={filters} targetLabel={target.label} onChange={setFilters} />
      </div>
      {target.notFound && filters.target ? (
        <EmptyState
          title={`${filters.target.kind === "endpoint" ? "Endpoint" : "Destination"} not found`}
          description={<code className="font-mono text-xs">{filters.target.id}</code>}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFilters({ ...filters, target: undefined })}
            >
              Clear filter
            </Button>
          }
        />
      ) : (
        <DashboardBlocks filters={filters} viewAllRef={viewAll} onOpen={sheet.open} />
      )}
      <DeliverySheet
        deliveryId={sheet.deliveryId}
        onClose={sheet.close}
        onRestoreFocus={() => {
          if (sheet.restoreFocus()) return true;
          viewAll.current?.focus();
          return viewAll.current !== null;
        }}
      />
    </div>
  );
}
