import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { useLive } from "@/features/live/live-context";

const WINDOW_MS = 7 * 24 * 3_600_000;
export const DEAD_LETTER_REFETCH_MS = 30_000;

/**
 * Dead letters created in the last 7 days, or `undefined` when unknown. Stats can't filter
 * by event, so nothing is requested with an event filter.
 */
export function useDeadLetterCount({
  destinationId,
  eventId,
}: {
  destinationId?: string;
  eventId?: string;
}): number | undefined {
  const { live } = useLive();
  const overview = useQuery({
    // `from` is left out of the key, which would otherwise change on every render.
    queryKey: queryKeys.stats.overview({ window: "7d", destination_id: destinationId }),
    queryFn: ({ signal }) =>
      request<components["schemas"]["StatsOverview"]>("GET", "/api/v1/stats/overview", {
        query: {
          from: new Date(Date.now() - WINDOW_MS).toISOString(),
          destination_id: destinationId,
        },
        signal,
      }),
    enabled: !eventId,
    staleTime: DEAD_LETTER_REFETCH_MS,
    refetchInterval: live ? DEAD_LETTER_REFETCH_MS : false,
    refetchIntervalInBackground: false,
  });

  // The count is an extra: a failure hides it instead of showing an error.
  if (eventId || overview.isError) return undefined;
  return overview.data?.deliveries.by_status.dead_letter;
}
