import { act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLive } from "@/features/live/live-context";
import { deliveriesPage, deliveryItem, statsOverview } from "@/test/fixtures";
import { stubFetch, type StubCall } from "@/test/fetch";
import { createTestQueryClient, renderHookWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import { useDeadLetterCount } from "./use-dead-letter-count";
import { useDeliveriesHead, useDeliveriesInfinite } from "./use-deliveries";

const first = deliveryItem(1, "2026-12-10T15:00:00.000000Z");
const second = deliveryItem(2, "2026-12-10T14:00:00.000000Z");
const DESTINATION = first.destination_id;
const QUERY = { status: "dead_letter", destination_id: DESTINATION };

beforeEach(() => {
  seedSession();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => vi.useRealTimers());

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const params = (call: StubCall) => new URLSearchParams(call.search);

function stubList() {
  return stubFetch({
    "GET /api/v1/deliveries": (call) => ({
      json: params(call).get("cursor") ? deliveriesPage([second]) : deliveriesPage([first], "c2"),
    }),
  });
}

function useList() {
  const list = useDeliveriesInfinite(QUERY);
  const head = useDeliveriesHead(QUERY, list.data, list.dataUpdatedAt);
  return { list, head, ...useLive() };
}

describe("deliveries queries", () => {
  it("loads more with the cursor and the same filters", async () => {
    const stub = stubList();
    const { result } = renderHookWithProviders(useList);
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.list.fetchNextPage());
    const last = params(stub.calls.at(-1)!);
    expect(Object.fromEntries(last)).toEqual({ ...QUERY, limit: "50", cursor: "c2" });
    await waitFor(() => expect(result.current.list.hasNextPage).toBe(false));
  });

  it("polls the first page only while Live is on, after one first request", async () => {
    const stub = stubList();
    const { result } = renderHookWithProviders(useList);
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));
    await advance(100);
    expect(stub.calls).toHaveLength(1);

    await advance(4000);
    expect(stub.calls).toHaveLength(2);
    expect(params(stub.calls[1]!).has("cursor")).toBe(false);

    act(() => result.current.setLive(false));
    await advance(20_000);
    expect(stub.calls).toHaveLength(2);
  });

  it("refetches the loaded pages when reopened after 30 s, not before", async () => {
    const stub = stubList();
    const queryClient = createTestQueryClient();
    const open = () => renderHookWithProviders(() => useDeliveriesInfinite(QUERY), { queryClient });

    const view = open();
    await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
    await act(() => view.result.current.fetchNextPage());
    view.unmount();

    await advance(10_000);
    const early = open();
    await advance(100);
    expect(stub.calls).toHaveLength(2);
    early.unmount();

    await advance(30_000);
    const late = open();
    expect(late.result.current.data?.pages).toHaveLength(2);
    await waitFor(() => expect(stub.calls).toHaveLength(4));
  });
});

describe("useDeadLetterCount", () => {
  const stubStats = () => stubFetch({ "GET /api/v1/stats/overview": { json: statsOverview } });

  it("counts the last 7 days of the destination", async () => {
    vi.setSystemTime(new Date("2026-12-10T15:00:00Z"));
    const stub = stubStats();
    const { result } = renderHookWithProviders(() =>
      useDeadLetterCount({ destinationId: DESTINATION }),
    );
    await waitFor(() => expect(result.current).toBe(9));
    const sent = params(stub.calls[0]!);
    expect(sent.get("destination_id")).toBe(DESTINATION);
    expect(sent.get("from")).toMatch(/^2026-12-03T15:00:\d{2}\.\d{3}Z$/);
  });

  it("sends nothing with an event filter", async () => {
    const stub = stubStats();
    const { result } = renderHookWithProviders(() =>
      useDeadLetterCount({ eventId: first.event_id }),
    );
    await advance(100);
    expect(result.current).toBeUndefined();
    expect(stub.calls).toHaveLength(0);
  });
});
