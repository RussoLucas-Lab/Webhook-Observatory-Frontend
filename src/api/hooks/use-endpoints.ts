import { useCallback } from "react";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { request } from "@/api/client";
import { isApiError, NetworkError } from "@/api/errors";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { toastApiError } from "@/api/toast";
import type { EndpointPatch } from "@/features/endpoints/endpoint-form";
import { LIVE_REFETCH_MS, useLive } from "@/features/live/live-context";
import { isUuid } from "@/lib/utils";

type Schemas = components["schemas"];
export type Endpoint = Schemas["EndpointRead"];
type EndpointRef = Pick<Endpoint, "id" | "project_id">;

export const RECENT_EVENTS = 10;

export const endpointDetailOptions = (id: string) =>
  queryOptions({
    queryKey: queryKeys.endpoints.detail(id),
    queryFn: ({ signal }) => request<Endpoint>("GET", `/api/v1/endpoints/${id}`, { signal }),
  });

/** No polling: endpoints change only by hand. An invalid id never sends a request. */
export function useEndpoint(id: string) {
  return useQuery({ ...endpointDetailOptions(id), enabled: isUuid(id) });
}

/** An endpoint that is already cached. Never requests it. */
export function useCachedEndpoint(id: string | undefined): Endpoint | undefined {
  const { data, error } = useQuery({ ...endpointDetailOptions(id ?? ""), enabled: false });
  return isApiError(error) && error.status === 404 ? undefined : data;
}

/** The newest events of an endpoint, polled while Live is on. */
export function useEndpointRecentEvents(endpointId: string) {
  const { refetchInterval } = useLive();
  const query = { endpoint_id: endpointId };
  return useQuery({
    queryKey: queryKeys.events.latest(query),
    queryFn: ({ signal }) =>
      request<Schemas["Page_EventSummary_"]>("GET", "/api/v1/events", {
        query: { ...query, limit: RECENT_EVENTS },
        signal,
      }),
    staleTime: LIVE_REFETCH_MS,
    refetchInterval,
    refetchIntervalInBackground: false,
  });
}

/** The table, the name index and the filter options of the project. */
const invalidateEndpointLists = (queryClient: QueryClient, projectId: string) =>
  queryClient.invalidateQueries({ queryKey: queryKeys.projects.endpoints(projectId) });

/** `exact`: the linked destinations share the prefix. */
const refetchEndpoint = (queryClient: QueryClient, id: string) =>
  queryClient.invalidateQueries({ queryKey: queryKeys.endpoints.detail(id), exact: true });

async function writeEndpoint(queryClient: QueryClient, endpoint: Endpoint) {
  const detail = { queryKey: queryKeys.endpoints.detail(endpoint.id), exact: true };
  // A read that started before the write would bring the old values back.
  await queryClient.cancelQueries(detail);
  queryClient.setQueryData(detail.queryKey, endpoint);
  void invalidateEndpointLists(queryClient, endpoint.project_id);
}

/** What the screen has to read again after a failed write. Branches on the status only. */
function recoverEndpoint(queryClient: QueryClient, { id, project_id }: EndpointRef, error: Error) {
  // 409: revoked meanwhile. 404: gone, so the refetch shows "not found". No response: unknown.
  if (!isApiError(error) || error.status === 409 || error.status === 404) {
    void refetchEndpoint(queryClient, id);
    void invalidateEndpointLists(queryClient, project_id);
  }
}

/** The two values that only the create response has. */
export interface IngestSecret {
  token: string;
  url: string;
}

/**
 * Keeps the variables of a mutation, which can hold the signature secret, out of the cache
 * once the request has settled.
 */
function useForgetful<Data, Variables>(mutation: {
  mutateAsync: (variables: Variables) => Promise<Data>;
  reset: () => void;
  isPending: boolean;
}) {
  const { mutateAsync, reset, isPending } = mutation;
  const save = useCallback(
    async (variables: Variables) => {
      try {
        return await mutateAsync(variables);
      } finally {
        reset();
      }
    },
    [mutateAsync, reset],
  );
  return { save, isPending };
}

/**
 * Not idempotent: every call creates an endpoint. The token and the ingest URL go to
 * `onSecret` and nowhere else: the mutation's result and the query cache never hold them.
 */
export function useCreateEndpoint(projectId: string, onSecret: (secret: IngestSecret) => void) {
  const queryClient = useQueryClient();
  return useForgetful(
    useMutation({
      mutationFn: async (body: Schemas["EndpointCreate"]): Promise<Endpoint> => {
        let created: Schemas["EndpointCreated"];
        try {
          created = await request("POST", `/api/v1/projects/${projectId}/endpoints`, { body });
        } catch (error) {
          if (isApiError(error)) throw error;
          // A cut-off 201 is no usable response either, and its error could quote the body.
          throw new NetworkError();
        }
        const { token, ingest_url: url, ...endpoint } = created;
        onSecret({ token, url });
        return endpoint;
      },
      gcTime: 0,
      meta: { errorToast: false },
      onSuccess: (endpoint) => writeEndpoint(queryClient, endpoint),
      onError: (error) => {
        // The endpoint may exist: show what is really there.
        if (!isApiError(error)) void invalidateEndpointLists(queryClient, projectId);
      },
    }),
  );
}

export function useUpdateEndpoint(
  endpoint: EndpointRef,
  {
    errorToast = false,
  }: {
    /** For a control without a place to show an error. */
    errorToast?: boolean;
  } = {},
) {
  const queryClient = useQueryClient();
  return useForgetful(
    useMutation({
      mutationFn: (body: EndpointPatch) =>
        request<Endpoint>("PATCH", `/api/v1/endpoints/${endpoint.id}`, { body }),
      gcTime: 0,
      meta: { errorToast },
      onSuccess: (updated) => writeEndpoint(queryClient, updated),
      onError: (error) => {
        // A dialog closes on a conflict, so only a toast can say why.
        if (!errorToast && isApiError(error) && error.status === 409) toastApiError(error);
        recoverEndpoint(queryClient, endpoint, error);
      },
    }),
  );
}

/** Idempotent, so it is safe to repeat after no response. */
export function useRevokeEndpoint(endpoint: EndpointRef) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => request<Endpoint>("POST", `/api/v1/endpoints/${endpoint.id}/revoke`),
    meta: { errorToast: false },
    onSuccess: (revoked) => writeEndpoint(queryClient, revoked),
    onError: (error) => {
      if (isApiError(error) && error.status === 409) toastApiError(error);
      recoverEndpoint(queryClient, endpoint, error);
    },
  });
}

function useLinkMutation(method: "PUT" | "DELETE", endpoint: EndpointRef) {
  const queryClient = useQueryClient();
  const links = { queryKey: queryKeys.endpoints.destinations(endpoint.id) };
  return useMutation({
    mutationFn: (destinationId: string) =>
      request<void>(method, `/api/v1/endpoints/${endpoint.id}/destinations/${destinationId}`),
    // Returned, so the request counts as pending until the list is up to date.
    onSuccess: () => queryClient.invalidateQueries(links),
    onError: (error) => {
      recoverEndpoint(queryClient, endpoint, error);
      const status = isApiError(error) ? error.status : null;
      // A 404 can be about the destination too: the refetches tell which.
      if (status === null || status === 404) void queryClient.invalidateQueries(links);
      if (status === 404) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.projects.destinations(endpoint.project_id),
        });
      }
    },
  });
}

export const useLinkDestination = (endpoint: EndpointRef) => useLinkMutation("PUT", endpoint);
export const useUnlinkDestination = (endpoint: EndpointRef) => useLinkMutation("DELETE", endpoint);
