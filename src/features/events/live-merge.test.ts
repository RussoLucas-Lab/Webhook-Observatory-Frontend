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
