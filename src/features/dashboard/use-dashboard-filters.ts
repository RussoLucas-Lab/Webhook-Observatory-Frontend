import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";
import { parseFilters, serialiseFilters, type DashboardFilters } from "./filters";

export function useDashboardFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);

  // Drop invalid values from the address bar without adding a history entry.
  useEffect(() => {
    const clean = serialiseFilters(filters, params);
    if (clean.toString() !== params.toString()) setParams(clean, { replace: true });
  }, [filters, params, setParams]);

  const setFilters = useCallback(
    (next: DashboardFilters) => setParams((prev) => serialiseFilters(next, prev)),
    [setParams],
  );

  return { filters, setFilters };
}
