import { describe, expect, it } from "vitest";
import { eventItem, eventSummaries } from "@/test/fixtures";
import { advanceLiveView, emptyLiveView, hasGap, mergeEvents, newIds } from "./live-merge";

const [failed, inProgress] = eventSummaries;
const ids = (list: { id: string }[]) => list.map((e) => e.id);

describe("mergeEvents", () => {
  it("updates a row in place and never duplicates it", () => {
    const updated = {
      ...inProgress!,
      delivery_summary: { ...inProgress!.delivery_summary, overall_status: "succeeded" as const },
    };
    const merged = mergeEvents([updated], [failed!, inProgress!, inProgress!]);
    expect(ids(merged)).toEqual([failed!.id, inProgress!.id]);
    expect(merged[1]!.delivery_summary.overall_status).toBe("succeeded");
  });

  it("puts new events on top and keeps rows the head no longer returns", () => {
    const fresh = eventItem(9, "2026-12-10T15:00:00.000000Z");
    expect(ids(mergeEvents([fresh], [failed!, inProgress!]))).toEqual([
      fresh.id,
      failed!.id,
      inProgress!.id,
    ]);
  });

  it("orders by microseconds, then id descending", () => {
    const a = eventItem(1, "2026-12-10T15:00:00.000001Z");
    const b = eventItem(2, "2026-12-10T15:00:00.000002Z");
    const c = eventItem(3, "2026-12-10T15:00:00.000001Z");
    expect(ids(mergeEvents([], [a, b, c]))).toEqual([b.id, c.id, a.id]);
  });

  it("detects new ids", () => {
    expect(newIds(new Set([failed!.id]), [failed!, inProgress!])).toEqual([inProgress!.id]);
  });
});

describe("hasGap", () => {
  const at = (n: number, minute: number) => eventItem(n, `2026-12-10T15:${minute}:00.000000Z`);
  const loaded = [at(1, 10)];

  it("is true for a full head entirely newer than the loaded rows", () => {
    expect(hasGap([at(3, 30), at(2, 20)], loaded, 2)).toBe(true);
  });

  it("is false when the head is partial, overlaps or nothing is loaded", () => {
    expect(hasGap([at(2, 20)], loaded, 2)).toBe(false);
    expect(hasGap([at(2, 20), loaded[0]!], loaded, 2)).toBe(false);
    expect(hasGap([at(3, 30), at(2, 20)], [], 2)).toBe(false);
  });
});

describe("advanceLiveView", () => {
  const at = (n: number) => eventItem(n, `2026-12-10T15:${String(n).padStart(2, "0")}:00.000000Z`);

  it("keeps rows that slid out of the polled window, and flags only polled rows as new", () => {
    const loaded = [at(1)];
    let view = advanceLiveView(emptyLiveView, "k", loaded, loaded, 2);
    expect(view.added).toEqual([]);
    view = advanceLiveView(view, "k", loaded, [at(2), at(1)], 2);
    expect(view.added).toEqual([at(2).id]);
    view = advanceLiveView(view, "k", loaded, [at(3), at(2)], 2);
    expect(ids(view.rows)).toEqual(ids([at(3), at(2), at(1)]));
  });

  it("does not merge a poll that leaves a gap, and starts over on a new key", () => {
    const loaded = [at(1)];
    const first = advanceLiveView(emptyLiveView, "k", loaded, loaded, 2);
    const gapped = advanceLiveView(first, "k", loaded, [at(4), at(3)], 2);
    expect(gapped.gap).toBe(true);
    expect(ids(gapped.rows)).toEqual([at(1).id]);
    const other = advanceLiveView(gapped, "other", [at(5)], [at(5)], 2);
    expect(other).toMatchObject({ gap: false, added: [] });
    expect(ids(other.rows)).toEqual([at(5).id]);
  });
});

describe("advanceLiveView, limit of rows added by polls", () => {
  const PAGE = 1000;
  const when = (n: number) =>
    new Date(Date.UTC(2026, 11, 10) + n * 1000).toISOString().replace(/Z$/, "000Z");
  const ev = (n: number) => eventItem(n, when(n));
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => ev(from + i));

  /** Seeds a view with `loaded`, then feeds it the heads. */
  function run(loaded: ReturnType<typeof ev>[], heads: ReturnType<typeof ev>[][], page = PAGE) {
    let view = advanceLiveView(emptyLiveView, "k", loaded, loaded, page);
    for (const head of heads) view = advanceLiveView(view, "k", loaded, head, page);
    return view;
  }

  it("is not full below the limit", () => {
    const view = run([ev(0)], [range(1, 499)]);
    expect(view.full).toBe(false);
    expect(view.rows).toHaveLength(500);
  });

  it("is full when polls have added 500 rows, and adds no more", () => {
    const loaded = [ev(0)];
    let view = run(loaded, [range(1, 500)]);
    expect(view.full).toBe(true);
    expect(view.rows).toHaveLength(501);

    view = advanceLiveView(view, "k", loaded, range(501, 510), PAGE);
    expect(view.full).toBe(true);
    expect(view.added).toEqual([]);
    expect(view.rows).toHaveLength(501);
  });

  it("adds none of a poll that would pass the limit", () => {
    const view = run([ev(0)], [range(1, 495), range(496, 510)]);
    expect(view.full).toBe(true);
    expect(view.rows).toHaveLength(496);
    expect(ids(view.rows)).not.toContain(ev(510).id);
  });

  it("keeps updating the rows shown at the limit", () => {
    const loaded = [ev(0)];
    const full = run(loaded, [range(1, 500)]);
    const done = {
      ...ev(250),
      delivery_summary: { ...ev(250).delivery_summary, overall_status: "succeeded" as const },
    };
    const view = advanceLiveView(full, "k", loaded, [ev(501), done], PAGE);
    expect(view.rows.find((e) => e.id === done.id)?.delivery_summary.overall_status).toBe(
      "succeeded",
    );
    expect(view.rows).toHaveLength(501);
  });

  it("doesn't count rows from the first load or from Load more", () => {
    const loaded = range(0, 599);
    const view = run(loaded, [range(600, 609)]);
    expect(view.full).toBe(false);
    expect(view.rows).toHaveLength(610);
  });

  it("is full together with a gap", () => {
    const loaded = [ev(0)];
    const full = run(loaded, [range(1, 500)]);
    // A full page of rows entirely newer than everything known.
    const view = advanceLiveView(full, "k", loaded, range(1000, 1009), 10);
    expect(view.gap).toBe(true);
    expect(view.full).toBe(true);
  });

  it("starts over with a new key", () => {
    const full = run([ev(0)], [range(1, 500)]);
    const view = advanceLiveView(full, "other", undefined, undefined, PAGE);
    expect(view.full).toBe(false);
  });
});
