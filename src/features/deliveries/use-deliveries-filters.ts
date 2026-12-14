import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";
import {
  clearFilters,
  parseFilters,
  serialiseFilters,
  toApiQuery,
  type DeliveriesFilters,
} from "./filters";

export function useDeliveriesFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const apiQuery = useMemo(() => toApiQuery(filters), [filters]);

  // Drop invalid values from the address bar without adding a history entry.
  useEffect(() => {
    const clean = serialiseFilters(filters, params);
    if (clean.toString() !== params.toString()) setParams(clean, { replace: true });
  }, [filters, params, setParams]);

  const setFilters = useCallback(
    (next: DeliveriesFilters) => setParams((prev) => serialiseFilters(next, prev)),
    [setParams],
  );
  const clearAll = useCallback(() => setParams((prev) => clearFilters(prev)), [setParams]);

  return { filters, apiQuery, setFilters, clearAll };
}
