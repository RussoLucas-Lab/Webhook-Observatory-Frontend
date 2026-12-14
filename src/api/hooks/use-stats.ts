import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import {
  WINDOW_MS,
  type ApiFilter,
  type StatsBucket,
  type StatsWindow,
} from "@/features/dashboard/filters";
import { useLive } from "@/features/live/live-context";

export const STATS_REFETCH_MS = 15_000;

/**
 * The keys hold the window's name, never a timestamp: `from` is computed per request and `to`
 * is left to the server, so every refetch moves the window over one cache entry.
 */
const from = (window: StatsWindow) => new Date(Date.now() - WINDOW_MS[window]).toISOString();

/** Shared with the Deliveries list's dead-letter count: one key, one query function. */
export function statsOverviewOptions(window: StatsWindow, filter: ApiFilter = {}) {
  return queryOptions({
    queryKey: queryKeys.stats.overview({ window, ...filter }),
    queryFn: ({ signal }) =>
      request<components["schemas"]["StatsOverview"]>("GET", "/api/v1/stats/overview", {
        query: { from: from(window), ...filter },
        signal,
      }),
  });
}

function usePolling() {
  const { live } = useLive();
  return {
    staleTime: STATS_REFETCH_MS,
    refetchInterval: live ? STATS_REFETCH_MS : (false as const),
    refetchIntervalInBackground: false,
    placeholderData: keepPreviousData,
  };
}

export function useStatsOverview(window: StatsWindow, filter: ApiFilter) {
  return useQuery({ ...statsOverviewOptions(window, filter), ...usePolling() });
}

export function useStatsTimeseries(window: StatsWindow, bucket: StatsBucket, filter: ApiFilter) {
  return useQuery({
    queryKey: queryKeys.stats.timeseries({ window, bucket, ...filter }),
    queryFn: ({ signal }) =>
      request<components["schemas"]["StatsTimeseries"]>("GET", "/api/v1/stats/timeseries", {
        query: { from: from(window), bucket, ...filter },
        signal,
      }),
    ...usePolling(),
  });
}
