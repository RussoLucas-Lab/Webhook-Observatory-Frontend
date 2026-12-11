import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { parseFilters, serialiseFilters, toApiQuery, type EventsFilters } from "./filters";

function resolveQuery(search: string, epoch: number) {
  const filters = parseFilters(new URLSearchParams(search));
  return { search, epoch, query: toApiQuery(filters, Date.now()) };
}

export function useEventsFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const search = serialiseFilters(filters).toString();

  // Drop invalid values from the address bar without adding a history entry.
  useEffect(() => {
    const clean = serialiseFilters(filters, params);
    if (clean.toString() !== params.toString()) setParams(clean, { replace: true });
  }, [filters, params, setParams]);

  // A relative range is resolved once per filter set, so cursors and polls share one window.
  const [epoch, setEpoch] = useState(0);
  const [resolved, setResolved] = useState(() => resolveQuery(search, epoch));
  let current = resolved;
  if (resolved.search !== search || resolved.epoch !== epoch) {
    current = resolveQuery(search, epoch);
    setResolved(current);
  }

  const setFilters = useCallback(
    (next: EventsFilters) => setParams((prev) => serialiseFilters(next, prev)),
    [setParams],
  );
  const renewWindow = useCallback(() => setEpoch((n) => n + 1), []);

  return { filters, setFilters, apiQuery: current.query, renewWindow };
}
