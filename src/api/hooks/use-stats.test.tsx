import { act } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFilterTarget } from "@/features/dashboard/use-filter-target";
import type { FilterTarget } from "@/features/dashboard/filters";
import { useLive } from "@/features/live/live-context";
import { activeDestination, deliveriesPage, statsOverview, statsTimeseries } from "@/test/fixtures";
import { problemBody, stubFetch, type StubHandler } from "@/test/fetch";
import { renderHookWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import { useLatestDeadLetters } from "./use-latest-dead-letters";
import { useStatsOverview, useStatsTimeseries } from "./use-stats";

const OVERVIEW = "/api/v1/stats/overview";
const SERIES = "/api/v1/stats/timeseries";
const ID = activeDestination.id;

beforeEach(() => {
  seedSession();
  vi.useFakeTimers({ now: Date.parse("2026-12-10T15:00:00Z") });
});
afterEach(() => vi.useRealTimers());

const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

function statsRoutes(): Record<string, StubHandler> {
  return {
    [`GET ${OVERVIEW}`]: { json: statsOverview },
    [`GET ${SERIES}`]: { json: statsTimeseries },
  };
}

describe("statistics hooks", () => {
  function useStats() {
    useStatsOverview("24h", { destination_id: ID });
    useStatsTimeseries("24h", "hour", { destination_id: ID });
    return { live: useLive(), client: useQueryClient() };
  }

  it("moves `from` with the clock over one cache entry per query", async () => {
    const { calls } = stubFetch(statsRoutes());
    const { result } = renderHookWithProviders(useStats);
    await tick(0);
    await tick(15_000);
    await tick(15_000);

    const froms = calls
      .filter((c) => c.path === OVERVIEW)
      .map((c) => new URLSearchParams(c.search).get("from")!);
    expect(froms).toEqual([
      "2026-12-09T15:00:00.000Z",
      "2026-12-09T15:00:15.000Z",
      "2026-12-09T15:00:30.000Z",
    ]);
    for (const call of calls) {
      const query = new URLSearchParams(call.search);
      expect(query.has("to")).toBe(false);
      expect(query.get("destination_id")).toBe(ID);
      expect(query.has("endpoint_id")).toBe(false);
    }
    expect(result.current.client.getQueryCache().findAll()).toHaveLength(2);
  });

  it("polls only while Live is on", async () => {
    const { calls } = stubFetch(statsRoutes());
    const { result } = renderHookWithProviders(useStats);
    await tick(0);
    act(() => result.current.live.setLive(false));
    await tick(60_000);
    expect(calls).toHaveLength(2);

    act(() => result.current.live.setLive(true));
    await tick(15_000);
    expect(calls.length).toBeGreaterThan(2);
  });

  it("requests five dead letters, and none with an endpoint filter", async () => {
    const { calls } = stubFetch({ "GET /api/v1/deliveries": { json: deliveriesPage([]) } });
    renderHookWithProviders(() => useLatestDeadLetters({ kind: "endpoint", id: ID }));
    await tick(0);
    expect(calls).toHaveLength(0);

    renderHookWithProviders(() => useLatestDeadLetters({ kind: "destination", id: ID }));
    await tick(0);
    expect(calls[0]!.search).toBe(`?status=dead_letter&destination_id=${ID}&limit=5`);
  });
});

describe("useFilterTarget", () => {
  const target: FilterTarget = { kind: "destination", id: ID };
  const DETAIL = `GET /api/v1/destinations/${ID}`;
  const page = (items: unknown[]) => ({ json: { items, next_cursor: null } });
  const project = { id: activeDestination.project_id, name: "shop-prod" };

  function indexRoutes(destinations: unknown[]): Record<string, StubHandler> {
    return {
      "GET /api/v1/projects": page([project]),
      [`GET /api/v1/projects/${project.id}/endpoints`]: page([]),
      [`GET /api/v1/projects/${project.id}/destinations`]: page(destinations),
    };
  }

  async function resolve(routes: Record<string, StubHandler>) {
    const stub = stubFetch(routes);
    const { result } = renderHookWithProviders(() => useFilterTarget(target));
    for (let i = 0; i < 5; i += 1) await tick(100);
    return { ...stub, result: result.current };
  }

  it("takes a known name from the index without a lookup", async () => {
    const { calls, result } = await resolve(indexRoutes([activeDestination]));
    expect(result).toEqual({ label: "Billing", notFound: false });
    expect(calls.some((c) => c.path === `/api/v1/destinations/${ID}`)).toBe(false);
  });

  it.each([
    [{ json: { ...activeDestination, name: "crm-sync" } }, "crm-sync", false],
    [{ status: 404, problem: problemBody(404, "Destination not found.") }, "b3f1c7a2", true],
    [{ status: 500, problem: problemBody(500, "boom") }, "b3f1c7a2", false],
  ])("looks up an unknown id: %o", async (answer, label, notFound) => {
    const { result } = await resolve({ ...indexRoutes([]), [DETAIL]: answer });
    expect(result).toEqual({ label, notFound });
  });
});
