import { useQuery } from "@tanstack/react-query";
import { statsOverviewOptions } from "@/api/hooks/use-stats";
import { useLive } from "@/features/live/live-context";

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
    ...statsOverviewOptions("7d", { destination_id: destinationId }),
    enabled: !eventId,
    staleTime: DEAD_LETTER_REFETCH_MS,
    refetchInterval: live ? DEAD_LETTER_REFETCH_MS : false,
    refetchIntervalInBackground: false,
  });

  // The count is an extra: a failure hides it instead of showing an error.
  if (eventId || overview.isError) return undefined;
  return overview.data?.deliveries.by_status.dead_letter;
}
