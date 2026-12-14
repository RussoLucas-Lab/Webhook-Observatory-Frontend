/** Pure helpers that combine the polled first page with the pages already loaded. */
import type { components } from "@/api/schema";
import { compareInstants, hasGap as hasListGap, newIds } from "@/features/live/live-list";

type EventSummary = components["schemas"]["EventSummary"];

/** Newest first, ties by id. UTC ISO strings of different precision don't compare as text. */
function newestFirst(a: EventSummary, b: EventSummary): number {
  return compareInstants(b.received_at, a.received_at) || b.id.localeCompare(a.id);
}

/**
 * One row per id, the head's copy winning. Loaded rows are never removed, even if they no
 * longer match a `delivery_status` filter.
 */
export function mergeEvents(
  head: readonly EventSummary[],
  loaded: readonly EventSummary[],
): EventSummary[] {
  const byId = new Map<string, EventSummary>();
  for (const event of loaded) byId.set(event.id, event);
  for (const event of head) byId.set(event.id, event);
  return [...byId.values()].sort(newestFirst);
}

export { newIds };

export function hasGap(
  head: readonly EventSummary[],
  loaded: readonly EventSummary[],
  limit: number,
): boolean {
  return hasListGap(head, loaded, limit, (event) => event.received_at);
}

export interface LiveView {
  /** Changes with the filters: a different key starts over. */
  key: string;
  head: readonly EventSummary[] | undefined;
  loaded: readonly EventSummary[] | undefined;
  /**
   * Every row polls have brought so far. The head window slides as events arrive, so rows
   * that fell out of it must be remembered here: they are in no loaded page.
   */
  polled: EventSummary[];
  rows: EventSummary[];
  /** Ids the latest poll added. */
  added: string[];
  gap: boolean;
}

export const emptyLiveView: LiveView = {
  key: "",
  head: undefined,
  loaded: undefined,
  polled: [],
  rows: [],
  added: [],
  gap: false,
};

export function advanceLiveView(
  previous: LiveView,
  key: string,
  loaded: readonly EventSummary[] | undefined,
  head: readonly EventSummary[] | undefined,
  limit: number,
): LiveView {
  // No pages (first load or reset): forget everything.
  if (!loaded) return { ...emptyLiveView, key };

  const seeded = previous.key === key && previous.loaded !== undefined;
  const base = seeded ? previous : emptyLiveView;
  let { polled, gap } = base;
  let added: string[] = [];

  if (head && head !== base.head) {
    const known = mergeEvents(base.polled, loaded);
    gap = hasGap(head, known, limit);
    if (!gap) {
      polled = mergeEvents(head, base.polled);
      if (seeded) added = newIds(new Set(known.map((event) => event.id)), head);
    }
  }

  return { key, head, loaded, polled, gap, added, rows: mergeEvents(polled, loaded) };
}
