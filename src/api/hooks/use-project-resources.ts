import { useInfiniteQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";

type Schemas = components["schemas"];

export const RESOURCES_PAGE_SIZE = 50;

interface Options {
  /** Cached data younger than this is not requested again on mount. */
  staleTime?: number;
}

function fetchPage<T>(path: string, cursor: string | null, signal: AbortSignal) {
  return request<T>("GET", path, { query: { limit: RESOURCES_PAGE_SIZE, cursor }, signal });
}

export function useProjectEndpointsInfinite(projectId: string, { staleTime = 0 }: Options = {}) {
  return useInfiniteQuery({
    queryKey: queryKeys.projects.endpoints(projectId, { limit: RESOURCES_PAGE_SIZE }),
    queryFn: ({ pageParam, signal }) =>
      fetchPage<Schemas["Page_EndpointRead_"]>(
        `/api/v1/projects/${projectId}/endpoints`,
        pageParam,
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    staleTime,
  });
}

export function useProjectDestinationsInfinite(projectId: string, { staleTime = 0 }: Options = {}) {
  return useInfiniteQuery({
    queryKey: queryKeys.projects.destinations(projectId, { limit: RESOURCES_PAGE_SIZE }),
    queryFn: ({ pageParam, signal }) =>
      fetchPage<Schemas["Page_DestinationRead_"]>(
        `/api/v1/projects/${projectId}/destinations`,
        pageParam,
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    staleTime,
  });
}
