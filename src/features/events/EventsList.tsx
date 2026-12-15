import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
import { LIVE_ROW_LIMIT } from "@/features/live/live-list";
import { useHighlight } from "@/features/live/use-highlight";
import { EventsTable } from "./EventsTable";
import { advanceLiveView, emptyLiveView } from "./live-merge";

const NO_EVENTS = (
  <EmptyState
    title="No events yet"
    description="Events appear here when a webhook is sent to an ingest URL."
  />
);

interface EventsListProps {
  /** Query of `GET /api/v1/events`, without `limit` and `cursor`. */
  query: Record<string, string | undefined>;
  /** Shown instead of the table when there are no events. */
  empty?: ReactNode;
  /** Replaces the default "Show latest", which restarts the list for the same query. */
  onShowLatest?: () => void;
}

/** The paginated, live events table with its states. The host owns the title and filters. */
export function EventsList({ query, empty = NO_EVENTS, onShowLatest }: EventsListProps) {
  const queryClient = useQueryClient();
  const list = useEventsInfinite(query);
  const head = useEventsHead(query, list.data, list.dataUpdatedAt);

  const loaded = useMemo(() => list.data?.pages.flatMap((page) => page.items), [list.data]);
  const headItems = loaded ? head.data?.items : undefined;
  const viewKey = JSON.stringify(query);
  const [view, setView] = useState(emptyLiveView);
  if (view.key !== viewKey || view.loaded !== loaded || view.head !== headItems) {
    setView(advanceLiveView(view, viewKey, loaded, headItems, EVENTS_PAGE_SIZE));
  }
  const highlighted = useHighlight(view.added);

  const { reportUpdated } = useLive();
  const updatedAt = Math.max(list.dataUpdatedAt, head.dataUpdatedAt);
  useEffect(() => reportUpdated(updatedAt), [updatedAt, reportUpdated]);

  /** Starts over from the newest events. */
  function showLatest() {
    queryClient.removeQueries({ queryKey: queryKeys.events.head(query), exact: true });
    if (onShowLatest) onShowLatest();
    else void queryClient.resetQueries({ queryKey: queryKeys.events.list(query), exact: true });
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
        ) : (
          empty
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
    <>
      {view.full || view.gap ? (
        <Banner
          variant="info"
          action={
            <Button variant="outline" size="sm" onClick={showLatest}>
              Show latest
            </Button>
          }
        >
          {view.full
            ? `Live added ${LIVE_ROW_LIMIT} new events. Show the latest to continue.`
            : "More new events arrived than fit in one page."}
        </Banner>
      ) : null}
      <div className="overflow-hidden rounded-lg border border-border bg-surface">{content()}</div>
    </>
  );
}
