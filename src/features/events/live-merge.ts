/** Pure helpers that combine the polled first page with the pages already loaded. */
import type { components } from "@/api/schema";

type EventSummary = components["schemas"]["EventSummary"];

/** Newest first, ties by id. UTC ISO strings of different precision don't compare as text. */
function newestFirst(a: EventSummary, b: EventSummary): number {
  return compareTime(b.received_at, a.received_at) || b.id.localeCompare(a.id);
}

/** Microsecond-safe: `Date.parse` alone would drop the last three digits. */
function compareTime(a: string, b: string): number {
  const micros = (iso: string) => (/\.(\d+)/.exec(iso)?.[1] ?? "").padEnd(6, "0").slice(3, 6);
  return Date.parse(a) - Date.parse(b) || micros(a).localeCompare(micros(b));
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

export function newIds(previous: ReadonlySet<string>, merged: readonly EventSummary[]): string[] {
  return merged.filter((event) => !previous.has(event.id)).map((event) => event.id);
}

/** More events arrived than fit in one page: merging would leave a silent hole. */
export function hasGap(
  head: readonly EventSummary[],
  loaded: readonly EventSummary[],
  limit: number,
): boolean {
  const newestLoaded = loaded[0];
  const oldestHead = head[head.length - 1];
  if (!newestLoaded || !oldestHead || head.length < limit) return false;
  const known = new Set(loaded.map((event) => event.id));
  if (head.some((event) => known.has(event.id))) return false;
  return compareTime(oldestHead.received_at, newestLoaded.received_at) > 0;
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
