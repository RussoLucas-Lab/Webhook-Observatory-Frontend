import { describe, expect, it } from "vitest";
import type { components } from "@/api/schema";
import type { DeliveryStatus } from "@/lib/status";
import { deliveryItem } from "@/test/fixtures";
import { advanceLiveView, emptyLiveView, type LiveView } from "./live-merge";

type Delivery = components["schemas"]["DeliveryRead"];

const LIMIT = 3;
const at = (seconds: number) => `2026-12-10T15:00:${String(seconds).padStart(2, "0")}.000000Z`;
const row = (n: number, overrides: Partial<Delivery> = {}) =>
  deliveryItem(n, at(n), { status: "retry_scheduled", ...overrides });
const ids = (view: LiveView) => view.rows.map((d) => Number(d.id.slice(-12)));

interface Step {
  loaded?: Delivery[];
  head?: Delivery[];
  opened?: Delivery;
}

/** A view fed step by step, the loaded pages staying as last given. */
function view(first: Delivery[], status?: DeliveryStatus, key = "k") {
  let loaded = first;
  let polls = 0;
  let current = advanceLiveView(
    emptyLiveView,
    { key, status, loaded, head: undefined, opened: undefined },
    LIMIT,
  );
  return {
    get current() {
      return current;
    },
    step({ loaded: next, head, opened }: Step) {
      loaded = next ?? loaded;
      current = advanceLiveView(
        current,
        { key, status, loaded, head: head && { items: head, at: ++polls }, opened },
        LIMIT,
      );
      return current;
    },
  };
}

describe("advanceLiveView", () => {
  it("updates a row in place, and an older copy never overwrites a newer one", () => {
    const v = view([row(2), row(1)]);
    const done = row(2, { status: "succeeded", updated_at: at(30) });
    expect(v.step({ head: [done, row(1)] }).rows[0]).toEqual(done);
    expect(v.step({ head: [row(2), row(1)] }).rows[0]).toEqual(done);
    expect(ids(v.current)).toEqual([2, 1]);
  });

  it("lets the opened delivery win a tie, without adding unlisted ones", () => {
    const v = view([row(1)]);
    const open = row(1, { attempt_count: 4 });
    expect(v.step({ head: [row(1)], opened: open }).rows[0]).toEqual(open);
    expect(ids(v.step({ opened: row(9) }))).toEqual([1]);
  });

  it("removes a row missing from a partial head", () => {
    const v = view([row(2), row(1)], "retry_scheduled");
    expect(ids(v.step({ head: [row(2)] }))).toEqual([2]);
  });

  it("keeps rows below a full head's window and removes those inside it", () => {
    const v = view([row(5), row(4), row(3), row(2), row(1)]);
    expect(ids(v.step({ head: [row(5), row(3), row(2)] }))).toEqual([5, 3, 2, 1]);
  });

  it("removes a row with another status from its tab, but not from All", () => {
    const done = row(1, { status: "succeeded", updated_at: at(30) });
    expect(ids(view([row(1)], "retry_scheduled").step({ opened: done }))).toEqual([]);
    expect(ids(view([row(1)]).step({ opened: done }))).toEqual([1]);
  });

  it("hides a row that left while only old copies exist, and brings back a newer one", () => {
    const v = view([row(2), row(1)], "retry_scheduled");
    v.step({ head: [row(2)] });
    expect(ids(v.step({ loaded: [row(2), row(1)] }))).toEqual([2]);
    expect(ids(v.step({ loaded: [row(2), row(1, { updated_at: at(40) })] }))).toEqual([2, 1]);
  });

  it("knows a row again when the head has it, even with the same updated_at", () => {
    const v = view([row(2), row(1)], "retry_scheduled");
    v.step({ head: [row(2)] });
    expect(ids(v.step({ head: [row(2), row(1)] }))).toEqual([2, 1]);
  });

  it("keeps rows that slid out of the head because newer ones arrived", () => {
    const v = view([row(3), row(2), row(1)]);
    const next = v.step({ head: [row(4), row(3), row(2)] });
    expect(ids(next)).toEqual([4, 3, 2, 1]);
    expect(next.added).toEqual([row(4).id]);
    expect(ids(v.step({ head: [row(5), row(4), row(3)] }))).toEqual([5, 4, 3, 2, 1]);
  });

  it("does not report rows added by loading more", () => {
    const v = view([row(3)]);
    expect(v.step({ loaded: [row(3), row(2)] }).added).toEqual([]);
  });

  it("merges and removes nothing on a gap", () => {
    const v = view([row(2), row(1)]);
    const gap = v.step({ head: [row(30), row(29), row(28)] });
    expect(gap.gap).toBe(true);
    expect(ids(gap)).toEqual([2, 1]);
    expect(v.step({ loaded: [row(2), row(1)] }).gap).toBe(true);
  });

  it("is not a gap when a tab's rows all changed between two polls", () => {
    const v = view([row(9), row(8), row(7)], "retry_scheduled");
    const next = v.step({ head: [row(3), row(2), row(1)] });
    expect(next.gap).toBe(false);
  });

  it("orders by microseconds, then by id", () => {
    const a = row(1, { created_at: "2026-12-10T15:00:00.000001Z" });
    const b = row(2, { created_at: "2026-12-10T15:00:00.000002Z" });
    const c = row(3, { created_at: "2026-12-10T15:00:00.000001Z" });
    expect(ids(view([a, b, c]).current)).toEqual([2, 3, 1]);
  });

  it("starts over on another key, and forgets everything without pages", () => {
    const v = view([row(1)]);
    const input = { status: undefined, head: undefined, opened: undefined };
    const other = advanceLiveView(v.current, { ...input, key: "x", loaded: [row(2)] }, LIMIT);
    expect(ids(other)).toEqual([2]);
    expect(advanceLiveView(other, { ...input, key: "x", loaded: undefined }, LIMIT).rows).toEqual(
      [],
    );
  });
});

describe("advanceLiveView, limit of rows added by polls", () => {
  const PAGE = 1000;
  const when = (n: number) =>
    new Date(Date.UTC(2026, 11, 10) + n * 1000).toISOString().replace(/Z$/, "000Z");
  const dl = (n: number, overrides: Partial<Delivery> = {}) =>
    deliveryItem(n, when(n), { status: "pending", ...overrides });
  const range = (from: number, to: number, overrides: Partial<Delivery> = {}) =>
    Array.from({ length: to - from + 1 }, (_, i) => dl(from + i, overrides));

  function run(
    loaded: Delivery[],
    heads: Delivery[][],
    status?: DeliveryStatus,
    page = PAGE,
  ): LiveView {
    let current = advanceLiveView(
      emptyLiveView,
      { key: "k", status, loaded, head: undefined, opened: undefined },
      page,
    );
    heads.forEach((items, i) => {
      current = advanceLiveView(
        current,
        { key: "k", status, loaded, head: { items, at: i + 1 }, opened: undefined },
        page,
      );
    });
    return current;
  }

  it("is full at 500 added rows, and adds no more", () => {
    const loaded = [dl(0)];
    let current = run(loaded, [[dl(0), ...range(1, 500)]]);
    expect(current.full).toBe(true);
    expect(current.rows).toHaveLength(501);

    current = advanceLiveView(
      current,
      {
        key: "k",
        status: undefined,
        loaded,
        head: { items: range(0, 510), at: 99 },
        opened: undefined,
      },
      PAGE,
    );
    expect(current.added).toEqual([]);
    expect(current.rows).toHaveLength(501);
  });

  it("keeps updating the rows shown at the limit", () => {
    const loaded = [dl(0)];
    const full = run(loaded, [[dl(0), ...range(1, 500)]]);
    const done = dl(250, { status: "succeeded", updated_at: when(9999) });
    const current = advanceLiveView(
      full,
      {
        key: "k",
        status: undefined,
        loaded,
        head: { items: [...range(0, 249), done, ...range(251, 501)], at: 99 },
        opened: undefined,
      },
      PAGE,
    );
    expect(current.rows.find((d) => d.id === done.id)?.status).toBe("succeeded");
    expect(current.rows).toHaveLength(501);
  });

  it("removes rows that no longer match the tab, also at the limit", () => {
    const loaded = [dl(0)];
    const full = run(loaded, [[dl(0), ...range(1, 500)]], "pending");
    const done = dl(250, { status: "succeeded", updated_at: when(9999) });
    const current = advanceLiveView(
      full,
      { key: "k", status: "pending", loaded, head: { items: [done], at: 99 }, opened: undefined },
      PAGE,
    );
    expect(current.rows.some((d) => d.id === done.id)).toBe(false);
  });

  it("doesn't count rows from loaded pages", () => {
    const current = run(range(0, 599), [range(0, 609)]);
    expect(current.full).toBe(false);
    expect(current.rows).toHaveLength(610);
  });

  it("doesn't count rows that left the tab", () => {
    // 600 deliveries pass through the Pending tab; each is gone from the next head.
    let current = run([], []);
    const poll = { at: 0 };
    for (let n = 1; n <= 600; n++) {
      current = advanceLiveView(
        current,
        {
          key: "k",
          status: "pending",
          loaded: [],
          head: {
            items: [dl(n), dl(n, { status: "succeeded", updated_at: when(n + 10_000) })].slice(
              0,
              1,
            ),
            at: ++poll.at,
          },
          opened: undefined,
        },
        PAGE,
      );
      current = advanceLiveView(
        current,
        {
          key: "k",
          status: "pending",
          loaded: [],
          head: {
            items: [dl(n, { status: "succeeded", updated_at: when(n + 10_000) })],
            at: ++poll.at,
          },
          opened: undefined,
        },
        PAGE,
      );
    }
    expect(current.rows).toHaveLength(0);
    expect(current.full).toBe(false);

    current = advanceLiveView(
      current,
      {
        key: "k",
        status: "pending",
        loaded: [],
        head: { items: [dl(700)], at: ++poll.at },
        opened: undefined,
      },
      PAGE,
    );
    expect(ids(current)).toEqual([700]);
  });

  it("is full together with a gap", () => {
    const loaded = [dl(0)];
    const full = run(loaded, [[dl(0), ...range(1, 500)]]);
    const current = advanceLiveView(
      full,
      {
        key: "k",
        status: undefined,
        loaded,
        head: { items: range(1000, 1009), at: 99 },
        opened: undefined,
      },
      10,
    );
    expect(current.gap).toBe(true);
    expect(current.full).toBe(true);
  });
});
