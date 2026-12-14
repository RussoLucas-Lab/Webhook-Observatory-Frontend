import { act, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { activeDestination, disabledDestination } from "@/test/fixtures";
import { stubFetch } from "@/test/fetch";
import { renderHookWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import { useProjectDestinations, useResourceIndex } from "./use-resource-index";

const PROJECT = activeDestination.project_id;
const project = {
  id: PROJECT,
  name: "Payments",
  description: null,
  created_at: "2026-12-09T10:00:00Z",
  updated_at: "2026-12-09T10:00:00Z",
};

beforeEach(() => seedSession());

function setup(destinations: () => unknown[]) {
  const stub = stubFetch({
    "GET /api/v1/projects": { json: { items: [project], next_cursor: null } },
    [`GET /api/v1/projects/${PROJECT}/endpoints`]: { json: { items: [], next_cursor: null } },
    [`GET /api/v1/projects/${PROJECT}/destinations`]: () => ({
      json: { items: destinations(), next_cursor: null },
    }),
  });
  const destinationCalls = () => stub.calls.filter((c) => c.path.endsWith("/destinations")).length;
  return { ...stub, destinationCalls };
}

describe("useProjectDestinations", () => {
  it("reads the cache the index filled, without a request", async () => {
    const { destinationCalls } = setup(() => [activeDestination]);
    const { queryClient, rerender } = renderHookWithProviders(() => useResourceIndex());
    await waitFor(() => expect(destinationCalls()).toBe(1));
    await waitFor(() =>
      expect(
        queryClient.getQueryData(["projects", "detail", PROJECT, "destinations", { all: true }]),
      ).toBeDefined(),
    );

    const second = renderHookWithProviders(() => useProjectDestinations(PROJECT), { queryClient });
    await waitFor(() => expect(second.result.current.data).toEqual([activeDestination]));
    expect(destinationCalls()).toBe(1);
    rerender();
  });

  it("refetches on mount when fresh, and updates the index statuses", async () => {
    let current: unknown[] = [activeDestination];
    const { destinationCalls } = setup(() => current);
    const index = renderHookWithProviders(() => useResourceIndex());
    await waitFor(() =>
      expect(index.result.current.destinations.get(activeDestination.id)?.status).toBe("active"),
    );
    expect(destinationCalls()).toBe(1);

    current = [{ ...activeDestination, status: "disabled" }, disabledDestination];
    const fresh = renderHookWithProviders(() => useProjectDestinations(PROJECT, { fresh: true }), {
      queryClient: index.queryClient,
    });
    await waitFor(() => expect(fresh.result.current.data).toHaveLength(2));
    expect(destinationCalls()).toBe(2);
    // The index shares the cache entry, so it sees the new status too.
    expect(
      renderHookWithProviders(() => useResourceIndex(), {
        queryClient: index.queryClient,
      }).result.current.destinations.get(activeDestination.id)?.status,
    ).toBe("disabled");
  });

  const useResolved = (projectId: string | undefined) =>
    useProjectDestinations(projectId, { fresh: true });

  it("sends nothing while the project is unknown", async () => {
    const { calls } = setup(() => [activeDestination]);
    const { result } = renderHookWithProviders(() => useResolved(undefined));
    await act(() => Promise.resolve());
    expect(result.current.fetchStatus).toBe("idle");
    expect(calls).toHaveLength(0);
  });

  it("requests once when a cold index resolves the project", async () => {
    const { destinationCalls } = setup(() => [activeDestination]);
    const { result } = renderHookWithProviders(() => {
      const index = useResourceIndex();
      return useResolved(index.destinations.get(activeDestination.id)?.projectId);
    });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    await act(() => Promise.resolve());
    expect(destinationCalls()).toBe(1);
  });

  it("refreshes once when the project is resolved after mounting, from a warm index", async () => {
    const { destinationCalls } = setup(() => [activeDestination]);
    const index = renderHookWithProviders(() => useResourceIndex());
    await waitFor(() => expect(destinationCalls()).toBe(1));
    await waitFor(() => expect(index.result.current.destinations.size).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 5));

    const resolved: { projectId?: string } = {};
    const late = renderHookWithProviders(() => useResolved(resolved.projectId), {
      queryClient: index.queryClient,
    });
    resolved.projectId = PROJECT;
    late.rerender();
    await waitFor(() => expect(destinationCalls()).toBe(2));
    late.rerender();
    await act(() => Promise.resolve());
    expect(destinationCalls()).toBe(2);
  });
});
