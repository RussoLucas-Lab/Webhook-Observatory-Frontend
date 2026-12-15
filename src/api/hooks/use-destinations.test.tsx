import { act, waitFor } from "@testing-library/react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it } from "vitest";
import { useLatestDeadLetters } from "@/api/hooks/use-latest-dead-letters";
import { useProjectDestinations } from "@/api/hooks/use-resource-index";
import {
  activeDestination,
  deadLetterDelivery,
  deliveriesPage,
  destinationsPage,
  paymentsProject,
  sampleDestinations,
} from "@/test/fixtures";
import { heldResponse, problemBody, stubFetch } from "@/test/fetch";
import { renderHookWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import {
  useCreateDestination,
  useDestination,
  useDestinationDeliveries,
  useUpdateDestination,
} from "./use-destinations";

const SECRET = "Bearer s3cr3t-value";
const LIST = `/api/v1/projects/${paymentsProject.id}/destinations`;
const ENDPOINTS = `/api/v1/projects/${paymentsProject.id}/endpoints`;
const DETAIL = `/api/v1/destinations/${activeDestination.id}`;
const auth_header = { name: "Authorization", value: SECRET };

const body = {
  name: "Billing",
  url: activeDestination.url,
  timeout_ms: 10000,
  max_attempts: 5,
  auth_header,
};

/** Everything both caches hold, as text. */
function cached(client: QueryClient): string {
  return JSON.stringify([
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.state),
    client
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state),
  ]);
}

beforeEach(() => seedSession());

describe("the auth header value", () => {
  const answers = [
    ["success", { status: 200, json: activeDestination }],
    ["a 422", { status: 422, problem: problemBody(422, "Invalid request.") }],
  ] as const;

  it.each(answers)("leaves the mutation cache after a create with %s", async (_, response) => {
    stubFetch({ [`POST ${LIST}`]: response });
    const { result, queryClient } = renderHookWithProviders(() =>
      useCreateDestination(paymentsProject.id),
    );

    await act(() => result.current.save(body).catch(() => {}));

    await waitFor(() => expect(cached(queryClient)).not.toContain(SECRET));
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
  });

  it.each(answers)("leaves the mutation cache after a save with %s", async (_, response) => {
    stubFetch({ [`PATCH ${DETAIL}`]: response });
    const { result, queryClient } = renderHookWithProviders(() =>
      useUpdateDestination(activeDestination),
    );

    await act(() => result.current.save({ auth_header }).catch(() => {}));

    await waitFor(() => expect(cached(queryClient)).not.toContain(SECRET));
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
  });
});

describe("useUpdateDestination", () => {
  it("keeps the new values when an older read answers late", async () => {
    const stale = heldResponse({ json: activeDestination });
    let reads = 0;
    const { calls } = stubFetch({
      [`GET ${DETAIL}`]: () => (reads++ === 0 ? { json: activeDestination } : stale.handler()),
      [`PATCH ${DETAIL}`]: { json: { ...activeDestination, name: "Payments" } },
    });
    const { result } = renderHookWithProviders(() => ({
      destination: useDestination(activeDestination.id),
      update: useUpdateDestination(activeDestination),
    }));
    await waitFor(() => expect(result.current.destination.data).toBeDefined());

    void result.current.destination.refetch();
    await waitFor(() => expect(calls.filter((call) => call.method === "GET")).toHaveLength(2));
    await act(() => result.current.update.save({ name: "Payments" }));
    await act(async () => stale.release());

    expect(result.current.destination.data?.name).toBe("Payments");
  });

  it("refreshes the project's destinations, and not its endpoints", async () => {
    const { calls } = stubFetch({
      [`GET ${LIST}`]: { json: destinationsPage(sampleDestinations) },
      [`GET ${ENDPOINTS}`]: { json: { items: [], next_cursor: null } },
      [`PATCH ${DETAIL}`]: { json: { ...activeDestination, name: "Payments" } },
    });
    const { result } = renderHookWithProviders(() => ({
      list: useProjectDestinations(paymentsProject.id),
      endpoints: useQuery({
        queryKey: ["projects", "detail", paymentsProject.id, "endpoints", {}],
        queryFn: () => fetch(`http://api.test${ENDPOINTS}`).then((r) => r.json()),
      }),
      update: useUpdateDestination(activeDestination),
    }));
    await waitFor(() => expect(result.current.list.data).toBeDefined());
    await waitFor(() => expect(result.current.endpoints.data).toBeDefined());
    const reads = (path: string) => calls.filter((call) => call.path === path).length;

    await act(() => result.current.update.save({ name: "Payments" }));

    await waitFor(() => expect(reads(LIST)).toBe(2));
    expect(reads(ENDPOINTS)).toBe(1);
  });
});

describe("useDestinationDeliveries", () => {
  it("doesn't share a cache entry with the dashboard's dead letters", async () => {
    const { calls } = stubFetch({
      "GET /api/v1/deliveries": { json: deliveriesPage([deadLetterDelivery]) },
    });
    const { result } = renderHookWithProviders(() => ({
      dashboard: useLatestDeadLetters({ kind: "destination", id: activeDestination.id }),
      screen: useDestinationDeliveries(activeDestination.id, "dead_letter"),
    }));
    await waitFor(() => expect(result.current.screen.data).toBeDefined());
    await waitFor(() => expect(result.current.dashboard.data).toBeDefined());

    const limits = calls.map((call) => new URLSearchParams(call.search).get("limit")).sort();
    expect(limits).toEqual(["10", "5"]);
  });
});
