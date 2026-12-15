/**
 * Pure helpers that combine the loaded pages, the polled first page and the opened delivery.
 * Unlike the Events list, a row leaves as soon as the app knows its status changed.
 */
import type { components } from "@/api/schema";
import { compareInstants, hasGap, LIVE_ROW_LIMIT } from "@/features/live/live-list";
import type { DeliveryStatus } from "@/lib/status";

type Delivery = components["schemas"]["DeliveryRead"];

/** The API order: newest first, ties by id. */
export function newestFirst(a: Delivery, b: Delivery): number {
  return compareInstants(b.created_at, a.created_at) || b.id.localeCompare(a.id);
}

export interface PolledHead {
  items: readonly Delivery[];
  /** When it was fetched. A new value is a new poll, even with unchanged items. */
  at: number;
}

export interface LiveViewInput {
  /** Changes with the filters: a different key starts over. */
  key: string;
  status: DeliveryStatus | undefined;
  loaded: readonly Delivery[] | undefined;
  /** Only a head fetched after the loaded pages: an older one proves nothing. */
  head: PolledHead | undefined;
  /** The delivery last opened or acted on. */
  opened: Delivery | undefined;
}

export interface LiveView {
  key: string;
  loaded: readonly Delivery[] | undefined;
  headAt: number | undefined;
  opened: Delivery | undefined;
  /** `at` of the last head that was applied. */
  appliedAt: number | undefined;
  /** The newest copy of every row seen. */
  known: ReadonlyMap<string, Delivery>;
  /** Rows a head proved gone, with the `updated_at` they left with. */
  left: ReadonlyMap<string, string>;
  rows: Delivery[];
  /** Ids the latest poll added. */
  added: string[];
  gap: boolean;
  /** Polls added `LIVE_ROW_LIMIT` rows: no more are added, the ones shown still update. */
  full: boolean;
}

export const emptyLiveView: LiveView = {
  key: "",
  loaded: undefined,
  headAt: undefined,
  opened: undefined,
  appliedAt: undefined,
  known: new Map(),
  left: new Map(),
  rows: [],
  added: [],
  gap: false,
  full: false,
};

/** The later `updated_at` wins. `winsTie` orders the sources: opened, head, loaded. */
function keepNewest(known: Map<string, Delivery>, copy: Delivery, winsTie: boolean) {
  const current = known.get(copy.id);
  const age = current ? compareInstants(copy.updated_at, current.updated_at) : 1;
  if (age > 0 || (age === 0 && winsTie)) known.set(copy.id, copy);
}

/** Marks the rows that sort inside the head's window but are not in it. */
function markLeft(
  known: ReadonlyMap<string, Delivery>,
  left: Map<string, string>,
  head: readonly Delivery[],
  limit: number,
) {
  const present = new Set(head.map((row) => row.id));
  const last = head.length < limit ? undefined : head[head.length - 1];
  for (const row of known.values()) {
    if (present.has(row.id)) left.delete(row.id);
    else if (!last || newestFirst(row, last) < 0) left.set(row.id, row.updated_at);
  }
}

export function advanceLiveView(previous: LiveView, input: LiveViewInput, limit: number): LiveView {
  const { key, status, loaded, head, opened } = input;
  const inputs = { key, loaded, opened, headAt: head?.at };
  // No pages (first load or reset): forget everything.
  if (!loaded) return { ...emptyLiveView, ...inputs };

  const seeded = previous.key === key && previous.loaded !== undefined;
  const base = seeded ? previous : emptyLiveView;
  const known = new Map(base.known);
  const left = new Map(base.left);
  let { appliedAt, gap, full } = base;
  let added: string[] = [];

  for (const row of loaded) keepNewest(known, row, false);

  if (head && head.at !== base.appliedAt) {
    appliedAt = head.at;
    const ordered = [...known.values()].sort(newestFirst);
    gap = hasGap(head.items, ordered, limit, (row) => row.created_at);
    const listed = new Set([...base.rows, ...loaded].map((row) => row.id));
    const fresh = head.items.filter(
      (row) => !listed.has(row.id) && (!status || row.status === status),
    );
    // Rows in a loaded page, and rows that left the tab, don't count: only what polls added.
    const loadedIds = new Set(loaded.map((row) => row.id));
    const count = base.rows.filter((row) => !loadedIds.has(row.id)).length;
    if (!full && count + fresh.length > LIVE_ROW_LIMIT) full = true;

    if (full) {
      // Rows already known keep up with their status; no row is added.
      for (const row of head.items) if (known.has(row.id)) keepNewest(known, row, true);
      if (!gap) markLeft(known, left, head.items, limit);
    } else if (!gap) {
      if (seeded) added = fresh.map((row) => row.id);
      for (const row of head.items) keepNewest(known, row, true);
      markLeft(known, left, head.items, limit);
      full = count + fresh.length === LIVE_ROW_LIMIT;
    }
  }

  // Keeps a listed row in step with its sheet; never adds a row the list doesn't have.
  if (opened && known.has(opened.id)) keepNewest(known, opened, true);

  const rows = [...known.values()]
    .filter((row) => {
      if (status && row.status !== status) return false;
      const leftAt = left.get(row.id);
      return leftAt === undefined || compareInstants(row.updated_at, leftAt) > 0;
    })
    .sort(newestFirst);

  return { ...inputs, appliedAt, known, left, rows, added, gap, full };
}
