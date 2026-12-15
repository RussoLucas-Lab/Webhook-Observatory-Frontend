import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { request } from "@/api/client";
import { isApiError, NetworkError } from "@/api/errors";
import { useForgetful } from "@/api/hooks/use-forgetful";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import type {
  AUTH_HEADER_REMOVAL,
  DestinationPatch,
} from "@/features/destinations/destination-form";
import { LIVE_REFETCH_MS, useLive } from "@/features/live/live-context";
import type { DeliveryStatus } from "@/lib/status";
import { isUuid } from "@/lib/utils";

type Schemas = components["schemas"];
export type Destination = Schemas["DestinationRead"];
type DestinationRef = Pick<Destination, "id" | "project_id">;

export const DESTINATION_DELIVERIES = 10;

const destinationDetailOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.destinations.detail(id),
    queryFn: ({ signal }) => request<Destination>("GET", `/api/v1/destinations/${id}`, { signal }),
  });

/** No polling: destinations change only by hand. An invalid id never sends a request. */
export function useDestination(id: string) {
  return useQuery({ ...destinationDetailOptions(id), enabled: isUuid(id) });
}

/** A destination that is already cached. Never requests it. */
export function useCachedDestination(id: string | undefined): Destination | undefined {
  const { data, error } = useQuery({ ...destinationDetailOptions(id ?? ""), enabled: false });
  return isApiError(error) && error.status === 404 ? undefined : data;
}

/** The newest deliveries to a destination in one status tab, polled while Live is on. */
export function useDestinationDeliveries(destinationId: string, status?: DeliveryStatus) {
  const { refetchInterval } = useLive();
  // The limit is part of the key: the dashboard reads the same filters with another.
  const query = { destination_id: destinationId, status, limit: DESTINATION_DELIVERIES };
  return useQuery({
    queryKey: queryKeys.deliveries.latest(query),
    queryFn: ({ signal }) =>
      request<Schemas["Page_DeliveryRead_"]>("GET", "/api/v1/deliveries", { query, signal }),
    staleTime: LIVE_REFETCH_MS,
    refetchInterval,
    refetchIntervalInBackground: false,
  });
}

/** The table, the name index (and its "paused") and the filter options of the project. */
const invalidateDestinationLists = (queryClient: QueryClient, projectId: string) =>
  queryClient.invalidateQueries({ queryKey: queryKeys.projects.destinations(projectId) });

/** Anything that isn't an API answer leaves the result unknown, a cut-off response included. */
async function send(method: "POST" | "PATCH", path: string, body: unknown): Promise<Destination> {
  try {
    return await request<Destination>(method, path, { body });
  } catch (error) {
    if (isApiError(error)) throw error;
    throw new NetworkError();
  }
}

/** Not idempotent: every call creates a destination. The dialog renders errors inline. */
export function useCreateDestination(projectId: string) {
  const queryClient = useQueryClient();
  return useForgetful(
    useMutation({
      mutationFn: (body: Schemas["DestinationCreate"]) =>
        send("POST", `/api/v1/projects/${projectId}/destinations`, body),
      // The body can hold the auth header value.
      gcTime: 0,
      meta: { errorToast: false },
      onSuccess: (destination) => {
        queryClient.setQueryData(queryKeys.destinations.detail(destination.id), destination);
        // Returned: when the dialog closes, the screen behind it already shows the new one, so
        // the focus isn't given to a button that is about to go.
        return invalidateDestinationLists(queryClient, projectId);
      },
      onError: (error) => {
        // The destination may exist: show what is really there.
        if (!isApiError(error)) void invalidateDestinationLists(queryClient, projectId);
      },
    }),
  );
}

/** Errors are shown by whoever saves. */
export function useUpdateDestination({ id, project_id }: DestinationRef) {
  const queryClient = useQueryClient();
  const detail = { queryKey: queryKeys.destinations.detail(id), exact: true };
  return useForgetful(
    useMutation({
      mutationFn: (body: DestinationPatch | typeof AUTH_HEADER_REMOVAL) =>
        send("PATCH", `/api/v1/destinations/${id}`, body),
      gcTime: 0,
      meta: { errorToast: false },
      onSuccess: async (destination) => {
        // A read that started before the write would bring the old values back.
        await queryClient.cancelQueries(detail);
        queryClient.setQueryData(detail.queryKey, destination);
        void invalidateDestinationLists(queryClient, project_id);
      },
      onError: (error) => {
        // 404: gone, so the refetch shows "not found". No response: unknown.
        if (!isApiError(error) || error.status === 404) {
          void queryClient.invalidateQueries(detail);
          void invalidateDestinationLists(queryClient, project_id);
        }
      },
    }),
  );
}
