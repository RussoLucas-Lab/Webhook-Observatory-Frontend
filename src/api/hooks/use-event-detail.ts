import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "@/api/client";
import { isApiError } from "@/api/errors";
import { fetchAll } from "@/api/hooks/use-resource-index";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { useLive } from "@/features/live/live-context";
import { downloadFilename } from "@/features/events/detail/body";
import { EVENT_POLL_MS, shouldPoll } from "@/features/events/detail/polling";
import { isUuid } from "@/lib/utils";

type Schemas = components["schemas"];
export type EventDetail = Schemas["EventDetail"];

export const eventDetailOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.events.detail(id),
    queryFn: ({ signal }) => request<EventDetail>("GET", `/api/v1/events/${id}`, { signal }),
  });

/**
 * The event with its deliveries. Refetched every 2 s while a delivery is open and Live is
 * on. An invalid id never sends a request.
 */
export function useEventDetail(id: string) {
  const { live } = useLive();
  return useQuery({
    ...eventDetailOptions(id),
    enabled: isUuid(id),
    refetchInterval: (query) =>
      shouldPoll(query.state.data, query.state.error, live) ? EVENT_POLL_MS : false,
    refetchIntervalInBackground: false,
  });
}

export const linkedDestinationsOptions = (endpointId: string) =>
  queryOptions({
    queryKey: queryKeys.endpoints.destinations(endpointId, { all: true }),
    queryFn: ({ signal }) =>
      fetchAll<Schemas["DestinationRead"]>(`/api/v1/endpoints/${endpointId}/destinations`, signal),
  });

/** Destinations linked to the event's endpoint. Only fetched while `enabled`. */
export function useLinkedDestinations(endpointId: string, enabled = true) {
  return useQuery({ ...linkedDestinationsOptions(endpointId), enabled });
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Needs the auth header, so it is a fetch + blob, not a link. Errors use the global toast. */
export function useDownloadEventBody(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ contentType }: { contentType: string | null }) => {
      const blob = await request<Blob>("GET", `/api/v1/events/${eventId}/body`, {
        parseAs: "blob",
      });
      saveBlob(blob, downloadFilename(eventId, contentType));
    },
    onError: (error) => {
      // A swept event: the detail refetch turns the screen into the retention state.
      if (isApiError(error) && error.status === 404) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(eventId) });
      }
    },
  });
}

/** Not idempotent: every call creates a delivery. The dialog renders errors inline. */
export function useReplayEvent(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ destinationId }: { destinationId: string }) =>
      request<Schemas["DeliveryRead"]>("POST", `/api/v1/events/${eventId}/replay`, {
        body: { destination_id: destinationId },
      }),
    meta: { errorToast: false },
    onSuccess: (delivery) => {
      // Shows the new row at once; the invalidation below brings the server's rollup.
      queryClient.setQueryData<EventDetail>(queryKeys.events.detail(eventId), (event) =>
        event && !event.deliveries.some((d) => d.id === delivery.id)
          ? { ...event, deliveries: [...event.deliveries, delivery] }
          : event,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.detail(eventId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.events.lists() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.deliveries.lists() });
    },
  });
}
