import { useEffect, useRef } from "react";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "@/api/client";
import { isApiError, isNetworkError } from "@/api/errors";
import { eventDetailOptions } from "@/api/hooks/use-event-detail";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { toastApiError } from "@/api/toast";
import { EVENT_POLL_MS, shouldPoll } from "@/features/events/detail/polling";
import { useLive } from "@/features/live/live-context";
import { isUuid } from "@/lib/utils";

type Schemas = components["schemas"];
type Delivery = Schemas["DeliveryRead"];

function pollInterval(delivery: Delivery | undefined, error: unknown, live: boolean) {
  return shouldPoll(delivery && { deliveries: [delivery] }, error, live) ? EVENT_POLL_MS : false;
}

export function deliveryDetailOptions(id: string) {
  return queryOptions({
    queryKey: queryKeys.deliveries.detail(id),
    queryFn: ({ signal }) => request<Delivery>("GET", `/api/v1/deliveries/${id}`, { signal }),
  });
}

/** Refetched every 2 s while open and Live is on. An invalid id never sends a request. */
export function useDelivery(id: string, { poll = true } = {}) {
  const { live } = useLive();
  return useQuery({
    ...deliveryDetailOptions(id),
    enabled: isUuid(id),
    refetchInterval: (query) => pollInterval(query.state.data, query.state.error, live && poll),
    refetchIntervalInBackground: false,
  });
}

/**
 * The attempts of a loaded delivery. They follow it: polled while it is, and requested
 * again whenever its `updated_at` changes, so a terminal delivery never keeps a timeline
 * that says "In progress".
 */
export function useDeliveryAttempts(delivery: Delivery | undefined) {
  const { live } = useLive();
  const queryClient = useQueryClient();
  const id = delivery?.id ?? "";
  const updatedAt = delivery?.updated_at;
  const previous = useRef({ id, updatedAt });

  const attempts = useQuery({
    queryKey: queryKeys.deliveries.attempts(id),
    queryFn: ({ signal }) =>
      request<{ items: Schemas["AttemptRead"][] }>("GET", `/api/v1/deliveries/${id}/attempts`, {
        signal,
      }),
    enabled: delivery !== undefined,
    refetchInterval: (query) => pollInterval(delivery, query.state.error, live),
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    const last = previous.current;
    previous.current = { id, updatedAt };
    if (last.id !== id || last.updatedAt === undefined || last.updatedAt === updatedAt) return;
    const queryKey = queryKeys.deliveries.attempts(id);
    // Cancel first: TanStack reuses an in-flight first load instead of restarting it.
    void queryClient
      .cancelQueries({ queryKey })
      .then(() => queryClient.invalidateQueries({ queryKey }));
  }, [id, updatedAt, queryClient]);

  return attempts;
}

/** Repeating a cancel is safe: the API answers 200 for an already cancelled delivery. */
export function useCancelDelivery(delivery: Pick<Delivery, "id" | "event_id">) {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.deliveries.detail(delivery.id);
  const invalidate = (key: readonly unknown[]) =>
    void queryClient.invalidateQueries({ queryKey: key });
  // Only the delivery: a poll in flight must not overwrite the result.
  const stopPoll = () => queryClient.cancelQueries({ queryKey, exact: true });

  return useMutation({
    mutationFn: () => request<Delivery>("POST", `/api/v1/deliveries/${delivery.id}/cancel`),
    meta: { errorToast: false },
    onMutate: stopPoll,
    onSuccess: async (cancelled) => {
      await stopPoll();
      queryClient.setQueryData(queryKey, cancelled);
      invalidate(queryKey);
      invalidate(queryKeys.events.detail(delivery.event_id));
      invalidate(queryKeys.events.lists());
      invalidate(queryKeys.deliveries.lists());
    },
    onError: (error) => {
      const stale = isApiError(error)
        ? error.status === 404 || error.status === 409
        : isNetworkError(error);
      if (!stale) return;
      invalidate(queryKey);
      // The listed status may be out of date too.
      invalidate(queryKeys.deliveries.lists());
    },
  });
}

type ReplaySource = Pick<Delivery, "id" | "event_id">;

/**
 * The delivery's event, needed by the Replay dialog. Loaded on demand, from the cache when
 * present, because it includes the body.
 */
export function useLoadEventForReplay(delivery?: ReplaySource) {
  const queryClient = useQueryClient();
  return useMutation({
    // A list passes the delivery to `mutate`; the detail fixes it up front.
    mutationFn: (target: ReplaySource | void) =>
      queryClient.ensureQueryData(eventDetailOptions((target ?? delivery!).event_id)),
    meta: { errorToast: false },
    onError: (error, target) => {
      if (isApiError(error) && error.status === 404) {
        // Gone by retention: the delivery refetch shows that.
        void queryClient.invalidateQueries({
          queryKey: queryKeys.deliveries.detail((target ?? delivery!).id),
        });
      } else if (!isApiError(error) || error.status !== 401) {
        toastApiError(error);
      }
    },
  });
}
