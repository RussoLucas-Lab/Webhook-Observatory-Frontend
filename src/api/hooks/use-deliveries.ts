import { useInfiniteQuery, useQuery, type InfiniteData } from "@tanstack/react-query";
import { request } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { LIVE_REFETCH_MS, useLive } from "@/features/live/live-context";

type DeliveriesPage = components["schemas"]["Page_DeliveryRead_"];

export const DELIVERIES_PAGE_SIZE = 50;
/** Reopening a tab after this long refetches its pages: a queue ages quickly. */
export const DELIVERIES_STALE_MS = 30_000;

function fetchDeliveries(
  query: Record<string, string | undefined>,
  cursor: string | null,
  signal: AbortSignal,
) {
  return request<DeliveriesPage>("GET", "/api/v1/deliveries", {
    query: { ...query, limit: DELIVERIES_PAGE_SIZE, cursor },
    signal,
  });
}

/** Pages loaded by the user. Not polled: freshness comes from `useDeliveriesHead`. */
export function useDeliveriesInfinite(query: Record<string, string | undefined>) {
  return useInfiniteQuery({
    queryKey: queryKeys.deliveries.list(query),
    queryFn: ({ pageParam, signal }) => fetchDeliveries(query, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    staleTime: DELIVERIES_STALE_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/** The first page, polled while Live is on. */
export function useDeliveriesHead(
  query: Record<string, string | undefined>,
  first: InfiniteData<DeliveriesPage> | undefined,
  firstUpdatedAt: number,
) {
  const { live, refetchInterval } = useLive();
  return useQuery({
    queryKey: queryKeys.deliveries.head(query),
    queryFn: ({ signal }) => fetchDeliveries(query, null, signal),
    enabled: live && first !== undefined,
    // Seeded with the page just loaded, so the first request is one interval later.
    initialData: first?.pages[0],
    initialDataUpdatedAt: firstUpdatedAt,
    staleTime: LIVE_REFETCH_MS,
    refetchInterval,
    refetchIntervalInBackground: false,
  });
}
