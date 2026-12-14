import { act, waitFor } from "@testing-library/react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { linkedDestinationsOptions } from "@/api/hooks/use-event-detail";
import { useProjectDestinations } from "@/api/hooks/use-resource-index";
import {
  activeEndpoint,
  createdEndpoint,
  CREATED_TOKEN,
  destinationsPage,
  paymentsProject,
  sampleDestinations,
} from "@/test/fixtures";
import { heldResponse, problemBody, stubFetch } from "@/test/fetch";
import { renderHookWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import { useCreateEndpoint, useEndpoint, useUpdateEndpoint } from "./use-endpoints";

const SECRET = "s3cr3t-value";
const CREATE = `POST /api/v1/projects/${paymentsProject.id}/endpoints`;
const DETAIL = `/api/v1/endpoints/${activeEndpoint.id}`;
const LINKS = `${DETAIL}/destinations`;
const DESTINATIONS = `/api/v1/projects/${paymentsProject.id}/destinations`;

const body = {
  name: "orders",
  signature_secret: SECRET,
  signature_header: "X-Signature",
  event_id_header: null,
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

describe("useCreateEndpoint", () => {
  it("hands over the token without caching it at any step", async () => {
    stubFetch({ [CREATE]: { status: 201, json: createdEndpoint } });
    const onSecret = vi.fn();
    const { result, queryClient } = renderHookWithProviders(() =>
      useCreateEndpoint(paymentsProject.id, onSecret),
    );
    const seen: string[] = [];
    queryClient.getQueryCache().subscribe(() => seen.push(cached(queryClient)));
    queryClient.getMutationCache().subscribe(() => seen.push(cached(queryClient)));

    await act(() => result.current.save(body));

    expect(onSecret).toHaveBeenCalledWith({
      token: CREATED_TOKEN,
      url: createdEndpoint.ingest_url,
    });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.join()).not.toContain(CREATED_TOKEN);
    expect(cached(queryClient)).not.toContain(CREATED_TOKEN);
  });

  it.each([
    ["success", { status: 201, json: createdEndpoint }],
    ["a 422", { status: 422, problem: problemBody(422, "Invalid request.") }],
  ])("drops the secret from the mutation cache after %s", async (_, response) => {
    stubFetch({ [CREATE]: response });
    const { result, queryClient } = renderHookWithProviders(() =>
      useCreateEndpoint(paymentsProject.id, () => {}),
    );

    await act(() => result.current.save(body).catch(() => {}));

    await waitFor(() => expect(cached(queryClient)).not.toContain(SECRET));
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
  });
});

describe("useUpdateEndpoint", () => {
  it("keeps the new values when an older read answers late", async () => {
    const stale = heldResponse({ json: activeEndpoint });
    let reads = 0;
    stubFetch({
      [`GET ${DETAIL}`]: () => (++reads === 1 ? { json: activeEndpoint } : stale.handler()),
      [`PATCH ${DETAIL}`]: { json: { ...activeEndpoint, status: "disabled" } },
    });
    const { result } = renderHookWithProviders(() => ({
      endpoint: useEndpoint(activeEndpoint.id),
      update: useUpdateEndpoint(activeEndpoint),
    }));
    await waitFor(() => expect(result.current.endpoint.data).toBeDefined());

    act(() => void result.current.endpoint.refetch());
    await act(() => result.current.update.save({ status: "disabled" }));
    await act(async () => stale.release());

    await waitFor(() => expect(result.current.endpoint.data?.status).toBe("disabled"));
  });

  it("does not request the links or the project's destinations again", async () => {
    const { calls } = stubFetch({
      [`GET ${DETAIL}`]: { json: activeEndpoint },
      [`GET ${LINKS}`]: { json: destinationsPage(sampleDestinations) },
      [`GET ${DESTINATIONS}`]: { json: destinationsPage(sampleDestinations) },
      [`PATCH ${DETAIL}`]: { json: { ...activeEndpoint, status: "disabled" } },
    });
    const { result } = renderHookWithProviders(() => ({
      endpoint: useEndpoint(activeEndpoint.id),
      links: useQuery(linkedDestinationsOptions(activeEndpoint.id)),
      destinations: useProjectDestinations(paymentsProject.id),
      update: useUpdateEndpoint(activeEndpoint),
    }));
    await waitFor(() => expect(result.current.links.data).toBeDefined());
    await waitFor(() => expect(result.current.destinations.data).toBeDefined());
    const before = calls.length;

    await act(() => result.current.update.save({ status: "disabled" }));

    expect(calls.slice(before).map((call) => `${call.method} ${call.path}`)).toEqual([
      `PATCH ${DETAIL}`,
    ]);
  });
});
