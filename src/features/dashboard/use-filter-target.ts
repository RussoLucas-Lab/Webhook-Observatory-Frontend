import { useQuery } from "@tanstack/react-query";
import { request } from "@/api/client";
import { isApiError } from "@/api/errors";
import { useResourceIndex } from "@/api/hooks/use-resource-index";
import { queryKeys } from "@/api/query-keys";
import { shortId } from "@/lib/format";
import type { FilterTarget } from "./filters";

/**
 * Names the filtered endpoint or destination. The statistics answer zeros for an id that
 * doesn't exist, so one missing from the index is looked up before it is trusted.
 */
export function useFilterTarget(target: FilterTarget | undefined): {
  /** The name, or the short id while unresolved. */
  label: string | undefined;
  notFound: boolean;
} {
  const index = useResourceIndex();
  const map = target?.kind === "destination" ? index.destinations : index.endpoints;
  const known = target ? map.get(target.id)?.name : undefined;
  const collection = target?.kind === "destination" ? "destinations" : "endpoints";

  const lookup = useQuery({
    queryKey: queryKeys[collection].detail(target?.id ?? ""),
    queryFn: ({ signal }) =>
      request<{ name: string }>("GET", `/api/v1/${collection}/${target!.id}`, { signal }),
    enabled: target !== undefined && !index.isLoading && known === undefined,
  });

  if (!target) return { label: undefined, notFound: false };
  return {
    label: known ?? lookup.data?.name ?? shortId(target.id),
    notFound: known === undefined && isApiError(lookup.error) && lookup.error.status === 404,
  };
}
