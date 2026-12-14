import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeadLetterCount } from "@/api/hooks/use-dead-letter-count";
import {
  DELIVERIES_PAGE_SIZE,
  useDeliveriesHead,
  useDeliveriesInfinite,
} from "@/api/hooks/use-deliveries";
import { deliveryDetailOptions } from "@/api/hooks/use-delivery-detail";
import { isApiError } from "@/api/errors";
import { queryKeys } from "@/api/query-keys";
import { errorMessage } from "@/api/toast";
import { Banner } from "@/components/common/Banner";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadMore } from "@/components/common/LoadMore";
import { SkeletonTable } from "@/components/common/Skeletons";
import { Button } from "@/components/ui/button";
import { useLive } from "@/features/live/live-context";
import { useHighlight } from "@/features/live/use-highlight";
import { getStatusMeta } from "@/lib/status";
import { DeliveriesFilterBar } from "./DeliveriesFilterBar";
import { DeliveriesTable } from "./DeliveriesTable";
import { DeliveriesTabs } from "./DeliveriesTabs";
import { DeliverySheet } from "./detail/DeliverySheet";
import { useDeliverySheet } from "./detail/use-delivery-sheet";
import { hasActiveFilters, type DeliveriesFilters } from "./filters";
import { advanceLiveView, emptyLiveView } from "./live-merge";
import { RowActionDialogs, type RestoreRowFocus } from "./RowActionDialogs";
import { useDeliveriesFilters } from "./use-deliveries-filters";
import { useRowActions } from "./use-row-actions";

function emptyCopy(status: DeliveriesFilters["status"]) {
  if (!status) {
    return {
      title: "No deliveries yet",
      description:
        "Deliveries are created when an event reaches an endpoint linked to a destination.",
    };
  }
  if (status === "dead_letter") {
    return {
      title: "No dead letters",
      description: "Deliveries that failed and won't be retried appear here.",
    };
  }
  return { title: `No ${getStatusMeta("delivery", status).label.toLowerCase()} deliveries` };
}

export default function DeliveriesPage() {
  const queryClient = useQueryClient();
  const { filters, apiQuery, setFilters, clearAll } = useDeliveriesFilters();
  const list = useDeliveriesInfinite(apiQuery);
  const head = useDeliveriesHead(apiQuery, list.data, list.dataUpdatedAt);
  const sheet = useDeliverySheet();
  const deadLetterCount = useDeadLetterCount(filters);
  const selectedTab = useRef<HTMLButtonElement>(null);
  const table = useRef<HTMLDivElement>(null);

  // The delivery last opened or acted on, read from its detail cache without requesting it.
  const [lastId, setLastId] = useState<string | null>(null);
  const [seenSheetId, setSeenSheetId] = useState<string | null>(null);
  if (sheet.deliveryId !== seenSheetId) {
    setSeenSheetId(sheet.deliveryId);
    if (sheet.deliveryId) setLastId(sheet.deliveryId);
  }
  const opened = useQuery({ ...deliveryDetailOptions(lastId ?? ""), enabled: false }).data;
  const actions = useRowActions(setLastId);

  const loaded = useMemo(() => list.data?.pages.flatMap((page) => page.items), [list.data]);
  // Only a head fetched after the loaded pages: its seed, or one cached earlier, proves nothing.
  const polled =
    head.data && head.dataUpdatedAt > list.dataUpdatedAt
      ? { items: head.data.items, at: head.dataUpdatedAt }
      : undefined;
  const viewKey = JSON.stringify(apiQuery);
  const [view, setView] = useState(emptyLiveView);
  if (
    view.key !== viewKey ||
    view.loaded !== loaded ||
    view.headAt !== polled?.at ||
    view.opened !== opened
  ) {
    setView(
      advanceLiveView(
        view,
        { key: viewKey, status: filters.status, loaded, head: polled, opened },
        DELIVERIES_PAGE_SIZE,
      ),
    );
  }
  const highlighted = useHighlight(view.added);

  const { reportUpdated } = useLive();
  const updatedAt = Math.max(list.dataUpdatedAt, head.dataUpdatedAt);
  useEffect(() => reportUpdated(updatedAt), [updatedAt, reportUpdated]);

  /** Starts over from the newest deliveries. */
  function showLatest() {
    queryClient.removeQueries({ queryKey: queryKeys.deliveries.head(apiQuery), exact: true });
    void queryClient.resetQueries({ queryKey: queryKeys.deliveries.list(apiQuery), exact: true });
  }

  const restoreRowFocus: RestoreRowFocus = ({ delivery, opener }, rowLeaves) => {
    const replayButton = () =>
      table.current?.querySelector<HTMLElement>(`[data-replay="${delivery.id}"]`);
    const stillThere = opener.isConnected && opener !== document.body ? opener : null;
    const target = rowLeaves ? null : (stillThere ?? replayButton());
    (target ?? selectedTab.current)?.focus();
  };

  function content() {
    if (!list.data) {
      if (!list.isError) return <SkeletonTable rows={8} columns={8} className="p-3.5" />;
      return (
        <ErrorState
          title="Could not load deliveries"
          detail={errorMessage(list.error)}
          requestId={(isApiError(list.error) && list.error.requestId) || undefined}
          onRetry={() => void list.refetch()}
        />
      );
    }

    return (
      <>
        {view.rows.length > 0 ? (
          <DeliveriesTable
            deliveries={view.rows}
            highlighted={highlighted}
            replayingId={actions.replayingId}
            onOpen={sheet.open}
            onCancel={actions.startCancel}
            onReplay={actions.startReplay}
          />
        ) : hasActiveFilters(filters) ? (
          <EmptyState
            title="No deliveries match these filters"
            action={
              <Button variant="outline" size="sm" onClick={clearAll}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState {...emptyCopy(filters.status)} />
        )}
        <LoadMore
          hasMore={list.hasNextPage}
          loading={list.isFetchingNextPage}
          error={list.isFetchNextPageError ? errorMessage(list.error) : null}
          onLoadMore={() => void list.fetchNextPage()}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-center justify-between gap-2.5">
        <h1 className="text-title font-semibold">Deliveries</h1>
        <p className="text-xs text-fg-muted">Showing latest · no totals</p>
      </div>
      <DeliveriesTabs
        status={filters.status}
        onSelect={(status) => setFilters({ ...filters, status })}
        deadLetterCount={deadLetterCount}
        selectedRef={selectedTab}
      >
        <DeliveriesFilterBar filters={filters} onChange={setFilters} onClearAll={clearAll} />
        {view.gap ? (
          <Banner
            variant="info"
            action={
              <Button variant="outline" size="sm" onClick={showLatest}>
                Show latest
              </Button>
            }
          >
            More new deliveries arrived than fit in one page.
          </Banner>
        ) : null}
        <div ref={table} className="overflow-hidden rounded-lg border border-border bg-surface">
          {content()}
        </div>
      </DeliveriesTabs>
      <RowActionDialogs
        actions={actions}
        leavesOnCancel={filters.status !== undefined}
        onRestoreFocus={restoreRowFocus}
      />
      <DeliverySheet
        deliveryId={sheet.deliveryId}
        onClose={sheet.close}
        onRestoreFocus={() => {
          if (!sheet.restoreFocus()) selectedTab.current?.focus();
          return true;
        }}
      />
    </div>
  );
}
