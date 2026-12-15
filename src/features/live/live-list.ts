/** Pure helpers shared by the lists that poll their first page. */

/**
 * Most rows a list adds from polls alone. Past it the list stops adding rows and asks the user to
 * show the latest, so a screen left open can't grow without bound.
 */
export const LIVE_ROW_LIMIT = 500;

/** Microsecond-safe: `Date.parse` alone would drop the last three digits. */
export function compareInstants(a: string, b: string): number {
  const micros = (iso: string) => (/\.(\d+)/.exec(iso)?.[1] ?? "").padEnd(6, "0").slice(3, 6);
  return Date.parse(a) - Date.parse(b) || micros(a).localeCompare(micros(b));
}

export function newIds(previous: ReadonlySet<string>, items: readonly { id: string }[]): string[] {
  return items.filter((item) => !previous.has(item.id)).map((item) => item.id);
}

/**
 * More items arrived than fit in one page: merging would leave a silent hole. `known` is
 * ordered newest first, and `createdAt` reads the timestamp the list is sorted by.
 */
export function hasGap<T extends { id: string }>(
  head: readonly T[],
  known: readonly T[],
  limit: number,
  createdAt: (item: T) => string,
): boolean {
  const newestKnown = known[0];
  const oldestHead = head[head.length - 1];
  if (!newestKnown || !oldestHead || head.length < limit) return false;
  const ids = new Set(known.map((item) => item.id));
  if (head.some((item) => ids.has(item.id))) return false;
  return compareInstants(createdAt(oldestHead), createdAt(newestKnown)) > 0;
}
