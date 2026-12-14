import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { isApiError } from "@/api/errors";
import { EVENTS_PAGE_SIZE, useEventsHead, useEventsInfinite } from "@/api/hooks/use-events";
import { queryKeys } from "@/api/query-keys";
import { Banner } from "@/components/common/Banner";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { LoadMore } from "@/components/common/LoadMore";
import { SkeletonTable } from "@/components/common/Skeletons";
import { Button } from "@/components/ui/button";
import { useLive } from "@/features/live/live-context";
import { useHighlight } from "@/features/live/use-highlight";
import { EventsFilterBar } from "./EventsFilterBar";
import { EventsTable } from "./EventsTable";
import { clearFilters, hasActiveFilters } from "./filters";
import { advanceLiveView, emptyLiveView } from "./live-merge";
import { useEventsFilters } from "./use-events-filters";

export default function EventsPage() {
  const queryClient = useQueryClient();
  const [, setParams] = useSearchParams();
  const { filters, setFilters, apiQuery, renewWindow } = useEventsFilters();
  const list = useEventsInfinite(apiQuery);
  const head = useEventsHead(apiQuery, list.data, list.dataUpdatedAt);

  const loaded = useMemo(() => list.data?.pages.flatMap((page) => page.items), [list.data]);
  const headItems = loaded ? head.data?.items : undefined;
  const viewKey = JSON.stringify(apiQuery);
  const [view, setView] = useState(emptyLiveView);
  if (view.key !== viewKey || view.loaded !== loaded || view.head !== headItems) {
    setView(advanceLiveView(view, viewKey, loaded, headItems, EVENTS_PAGE_SIZE));
  }
  const highlighted = useHighlight(view.added);

  const { reportUpdated } = useLive();
  const updatedAt = Math.max(list.dataUpdatedAt, head.dataUpdatedAt);
  useEffect(() => reportUpdated(updatedAt), [updatedAt, reportUpdated]);

  const clearAll = () => setParams((prev) => clearFilters(prev));

  /** Starts over from the newest events. */
  function showLatest() {
    queryClient.removeQueries({ queryKey: queryKeys.events.head(apiQuery), exact: true });
    // A relative range moves to "now" (a new key); otherwise the same key must be emptied.
    if (filters.range) renewWindow();
    else void queryClient.resetQueries({ queryKey: queryKeys.events.list(apiQuery), exact: true });
  }

  function content() {
    if (!list.data) {
      if (!list.isError) return <SkeletonTable rows={8} columns={7} className="p-3.5" />;
      const error = isApiError(list.error) ? list.error : null;
      return (
        <ErrorState
          title="Could not load events"
          detail={error?.detail ?? list.error.message}
          requestId={error?.requestId ?? undefined}
          onRetry={() => void list.refetch()}
        />
      );
    }

    return (
      <>
        {view.rows.length > 0 ? (
          <EventsTable events={view.rows} highlighted={highlighted} />
        ) : hasActiveFilters(filters) ? (
          <EmptyState
            title="No events match these filters"
            action={
              <Button variant="outline" size="sm" onClick={clearAll}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No events yet"
            description="Events appear here when a webhook is sent to an ingest URL."
          />
        )}
        <LoadMore
          hasMore={list.hasNextPage}
          loading={list.isFetchingNextPage}
          error={
            list.isFetchNextPageError
              ? isApiError(list.error)
                ? list.error.detail
                : list.error.message
              : null
          }
          onLoadMore={() => void list.fetchNextPage()}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-center justify-between gap-2.5">
        <h1 className="text-title font-semibold">Events</h1>
        <p className="text-xs text-fg-muted">Showing latest · no totals</p>
      </div>
      <EventsFilterBar filters={filters} onChange={setFilters} onClearAll={clearAll} />
      {view.gap ? (
        <Banner
          variant="info"
          action={
            <Button variant="outline" size="sm" onClick={showLatest}>
              Show latest
            </Button>
          }
        >
          More new events arrived than fit in one page.
        </Banner>
      ) : null}
      <div className="overflow-hidden rounded-lg border border-border bg-surface">{content()}</div>
    </div>
  );
}
