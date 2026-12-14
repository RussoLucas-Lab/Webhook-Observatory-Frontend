import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import type { FilterTarget } from "@/features/dashboard/filters";
import { LIVE_REFETCH_MS, useLive } from "@/features/live/live-context";

export const LATEST_DEAD_LETTERS = 5;

/**
 * The newest dead letters. Deliveries can't be filtered by endpoint, so with one selected
 * nothing is requested.
 */
export function useLatestDeadLetters(target: FilterTarget | undefined) {
  const { refetchInterval } = useLive();
  const destinationId = target?.kind === "destination" ? target.id : undefined;
  const query = { status: "dead_letter", destination_id: destinationId };

  return useQuery({
    queryKey: queryKeys.deliveries.latest(query),
    queryFn: ({ signal }) =>
      request<components["schemas"]["Page_DeliveryRead_"]>("GET", "/api/v1/deliveries", {
        query: { ...query, limit: LATEST_DEAD_LETTERS },
        signal,
      }),
    enabled: target?.kind !== "endpoint",
    staleTime: LIVE_REFETCH_MS,
    refetchInterval,
    refetchIntervalInBackground: false,
  });
}
