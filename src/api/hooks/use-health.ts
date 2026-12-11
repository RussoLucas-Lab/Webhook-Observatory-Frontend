import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import { isApiError } from "@/api/errors";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";

export type HealthState = "ok" | "degraded" | "unreachable" | "unknown";

export const HEALTH_POLL_MS = 20_000;

/** Polls the public `/health` of `baseUrl` (no key needed). Pass null to disable. */
export function useHealth(baseUrl: string | null): HealthState {
  const query = useQuery({
    queryKey: queryKeys.health(baseUrl ?? ""),
    queryFn: ({ signal }) =>
      request<components["schemas"]["HealthResponse"]>("GET", "/health", {
        credentials: { baseUrl: baseUrl ?? "" },
        signal,
      }),
    enabled: baseUrl !== null,
    refetchInterval: HEALTH_POLL_MS,
    retry: false,
  });

  if (query.isError) {
    return isApiError(query.error) && query.error.status === 503 ? "degraded" : "unreachable";
  }
  return query.isSuccess ? "ok" : "unknown";
}
