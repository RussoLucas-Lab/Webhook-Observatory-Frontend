import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { queryKeys } from "@/api/query-keys";
import { EmptyState } from "@/components/common/EmptyState";
import { Button } from "@/components/ui/button";
import { EventsFilterBar } from "./EventsFilterBar";
import { EventsList } from "./EventsList";
import { clearFilters, hasActiveFilters } from "./filters";
import { useEventsFilters } from "./use-events-filters";

export default function EventsPage() {
  const queryClient = useQueryClient();
  const [, setParams] = useSearchParams();
  const { filters, setFilters, apiQuery, renewWindow } = useEventsFilters();

  const clearAll = () => setParams((prev) => clearFilters(prev));

  /** A relative range moves to "now" (a new key); otherwise the same key must be emptied. */
  function showLatest() {
    if (filters.range) renewWindow();
    else void queryClient.resetQueries({ queryKey: queryKeys.events.list(apiQuery), exact: true });
  }

  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-center justify-between gap-2.5">
        <h1 className="text-title font-semibold">Events</h1>
        <p className="text-xs text-fg-muted">Showing latest · no totals</p>
      </div>
      <EventsFilterBar filters={filters} onChange={setFilters} onClearAll={clearAll} />
      <EventsList
        query={apiQuery}
        onShowLatest={showLatest}
        empty={
          hasActiveFilters(filters) ? (
            <EmptyState
              title="No events match these filters"
              action={
                <Button variant="outline" size="sm" onClick={clearAll}>
                  Clear filters
                </Button>
              }
            />
          ) : undefined
        }
      />
    </div>
  );
}
