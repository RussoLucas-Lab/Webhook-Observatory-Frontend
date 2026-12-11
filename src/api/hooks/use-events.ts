import { useInfiniteQuery, useQuery, type InfiniteData } from "@tanstack/react-query";
import { request } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { LIVE_REFETCH_MS, useLive } from "@/features/live/live-context";

type EventsPage = components["schemas"]["Page_EventSummary_"];

export const EVENTS_PAGE_SIZE = 50;

function fetchEvents(
  query: Record<string, string | undefined>,
  cursor: string | null,
  signal: AbortSignal,
) {
  return request<EventsPage>("GET", "/api/v1/events", {
    query: { ...query, limit: EVENTS_PAGE_SIZE, cursor },
    signal,
  });
}

/**
 * Pages loaded by the user. Never refetched on its own (a refetch repeats *every* page):
 * freshness comes from `useEventsHead`.
 */
export function useEventsInfinite(query: Record<string, string | undefined>) {
  return useInfiniteQuery({
    queryKey: queryKeys.events.list(query),
    queryFn: ({ pageParam, signal }) => fetchEvents(query, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** The first page, polled while Live is on. */
export function useEventsHead(
  query: Record<string, string | undefined>,
  first: InfiniteData<EventsPage> | undefined,
  firstUpdatedAt: number,
) {
  const { live, refetchInterval } = useLive();
  return useQuery({
    queryKey: queryKeys.events.head(query),
    queryFn: ({ signal }) => fetchEvents(query, null, signal),
    enabled: live && first !== undefined,
    // Seeded with the page just loaded, so the first request is one interval later.
    initialData: first?.pages[0],
    initialDataUpdatedAt: firstUpdatedAt,
    staleTime: LIVE_REFETCH_MS,
    refetchInterval,
    refetchIntervalInBackground: false,
  });
}
