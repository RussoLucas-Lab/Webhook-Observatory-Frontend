import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import { shortId } from "@/lib/format";

type Schemas = components["schemas"];

export interface ResourceInfo {
  name: string;
  projectId: string;
  /** Endpoint or destination status (P5 derives "paused" from a disabled destination). */
  status: string;
}

const PAGE_LIMIT = 200;
export const RESOURCE_INDEX_STALE_MS = 5 * 60_000;

interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export async function fetchAll<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  do {
    const page: Page<T> = await request<Page<T>>("GET", path, {
      query: { limit: PAGE_LIMIT, cursor },
      signal,
    });
    items.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor);
  return items;
}

const EMPTY = new Map<string, ResourceInfo>();

function toMap<T extends { id: string; name: string; project_id: string; status: string }>(
  lists: (T[] | undefined)[],
): Map<string, ResourceInfo> {
  const map = new Map<string, ResourceInfo>();
  for (const list of lists) {
    for (const item of list ?? []) {
      map.set(item.id, { name: item.name, projectId: item.project_id, status: item.status });
    }
  }
  return map;
}

/**
 * Index of every endpoint and destination by id, built from the project lists. One query per
 * list, shared through the query cache.
 */
export function useResourceIndex() {
  const projects = useQuery({
    queryKey: queryKeys.projects.list({ all: true }),
    queryFn: ({ signal }) => fetchAll<Schemas["ProjectRead"]>("/api/v1/projects", signal),
    staleTime: RESOURCE_INDEX_STALE_MS,
  });
  const projectIds = (projects.data ?? []).map((p) => p.id);

  const endpoints = useQueries({
    queries: projectIds.map((id) => ({
      queryKey: queryKeys.projects.endpoints(id, { all: true }),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchAll<Schemas["EndpointRead"]>(`/api/v1/projects/${id}/endpoints`, signal),
      staleTime: RESOURCE_INDEX_STALE_MS,
    })),
    combine: (results) => ({
      map: toMap(results.map((r) => r.data)),
      pending: results.some((r) => r.isPending),
    }),
  });

  const destinations = useQueries({
    queries: projectIds.map((id) => ({
      queryKey: queryKeys.projects.destinations(id, { all: true }),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchAll<Schemas["DestinationRead"]>(`/api/v1/projects/${id}/destinations`, signal),
      staleTime: RESOURCE_INDEX_STALE_MS,
    })),
    combine: (results) => ({
      map: toMap(results.map((r) => r.data)),
      pending: results.some((r) => r.isPending),
    }),
  });

  const projectNames = new Map((projects.data ?? []).map((p) => [p.id, p.name]));

  return {
    projects: projectNames,
    endpoints: projects.isError ? EMPTY : endpoints.map,
    destinations: projects.isError ? EMPTY : destinations.map,
    isLoading: projects.isPending || endpoints.pending || destinations.pending,
    isError: projects.isError,
  };
}

/**
 * Every destination of one project. Shares its cache entry with the resource index, so
 * `fresh` (refetch on mount even if cached) also corrects names and statuses elsewhere.
 * `projectId` may still be unknown: no request is sent until it is.
 */
export function useProjectDestinations(projectId: string | undefined, { fresh = false } = {}) {
  const [mountedAt] = useState(() => Date.now());
  return useQuery({
    queryKey: queryKeys.projects.destinations(projectId ?? "", { all: true }),
    queryFn: ({ signal }) =>
      fetchAll<Schemas["DestinationRead"]>(`/api/v1/projects/${projectId}/destinations`, signal),
    enabled: projectId !== undefined,
    // For a project resolved after mounting: data cached before then is stale, data the
    // index has only just loaded is not requested again.
    staleTime: fresh
      ? (query) => (query.state.dataUpdatedAt < mountedAt ? 0 : RESOURCE_INDEX_STALE_MS)
      : RESOURCE_INDEX_STALE_MS,
    refetchOnMount: fresh ? "always" : true,
  });
}

export interface ResolvedName {
  /** The name when resolved, otherwise the short id. */
  label: string;
  resolved: boolean;
}

function resolved(name: string | undefined, id: string): ResolvedName {
  return name !== undefined
    ? { label: name, resolved: true }
    : { label: shortId(id), resolved: false };
}

export function resolveName(map: Map<string, ResourceInfo>, id: string): ResolvedName {
  return resolved(map.get(id)?.name, id);
}

export function useEndpointName(id: string): ResolvedName {
  return resolveName(useResourceIndex().endpoints, id);
}

export function useDestinationName(id: string): ResolvedName {
  return resolveName(useResourceIndex().destinations, id);
}

export function useProjectName(id: string): ResolvedName {
  return resolved(useResourceIndex().projects.get(id), id);
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export type ResourceOption = ResourceInfo & { id: string };

function toOptions(map: Map<string, ResourceInfo>): ResourceOption[] {
  return [...map].map(([id, info]) => ({ id, ...info })).sort(byName);
}

export function useProjectOptions(): { id: string; name: string }[] {
  return [...useResourceIndex().projects].map(([id, name]) => ({ id, name })).sort(byName);
}

/** Revoked and disabled endpoints are included: their past events remain listable. */
export function useEndpointOptions(projectId?: string): ResourceOption[] {
  return toOptions(useResourceIndex().endpoints).filter(
    (endpoint) => !projectId || endpoint.projectId === projectId,
  );
}

/** Disabled destinations are included: their deliveries remain listable. */
export function useDestinationOptions(): ResourceOption[] {
  return toOptions(useResourceIndex().destinations);
}
