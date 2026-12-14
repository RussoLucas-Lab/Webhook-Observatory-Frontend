import { act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useProjectEndpointsInfinite } from "@/api/hooks/use-project-resources";
import { queryKeys } from "@/api/query-keys";
import { useSetupProgress } from "@/features/projects/use-setup-progress";
import {
  activeDestination,
  activeEndpoint,
  destinationsPage,
  endpointsPage,
  paymentsProject,
  projectsPage,
  revokedEndpoint,
  sampleProjects,
} from "@/test/fixtures";
import { stubFetch, type StubCall } from "@/test/fetch";
import { renderHookWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import {
  useCreateProject,
  useProject,
  useProjectsInfinite,
  useUpdateProject,
} from "./use-projects";
import { useResourceIndex } from "./use-resource-index";

const ID = paymentsProject.id;
const DETAIL = `/api/v1/projects/${ID}`;
const renamed = { ...paymentsProject, name: "Payments EU" };

const count = (calls: StubCall[], method: string, path: string) =>
  calls.filter((call) => call.method === method && call.path === path).length;

beforeEach(() => seedSession());
afterEach(() => vi.useRealTimers());

describe("cache", () => {
  function setup() {
    return stubFetch({
      "GET /api/v1/projects": { json: projectsPage(sampleProjects) },
      "POST /api/v1/projects": { status: 201, json: paymentsProject },
      [`GET ${DETAIL}`]: { json: paymentsProject },
      [`PATCH ${DETAIL}`]: { json: renamed },
      [`GET ${DETAIL}/endpoints`]: { json: endpointsPage([activeEndpoint]) },
      [`GET ${DETAIL}/destinations`]: { json: destinationsPage([]) },
      [`GET /api/v1/projects/${sampleProjects[1]!.id}/endpoints`]: { json: endpointsPage([]) },
      [`GET /api/v1/projects/${sampleProjects[1]!.id}/destinations`]: {
        json: destinationsPage([]),
      },
    });
  }

  it("keeps paginated and index entries apart and refreshes both after a create", async () => {
    const { calls } = setup();
    const { result, queryClient } = renderHookWithProviders(() => ({
      list: useProjectsInfinite(),
      index: useResourceIndex(),
      create: useCreateProject(),
    }));
    await waitFor(() => expect(result.current.index.isLoading).toBe(false));
    await waitFor(() => expect(result.current.list.data).toBeDefined());
    expect(queryClient.getQueryData(queryKeys.projects.list({ all: true }))).toHaveLength(2);
    expect(result.current.list.data!.pages[0]!.items).toHaveLength(2);
    const before = count(calls, "GET", "/api/v1/projects");

    await act(() => result.current.create.mutateAsync({ name: "Payments" }));

    expect(queryClient.getQueryData(queryKeys.projects.detail(ID))).toEqual(paymentsProject);
    await waitFor(() => expect(count(calls, "GET", "/api/v1/projects")).toBe(before + 2));
  });

  it("does not refetch endpoints or destinations after a rename", async () => {
    const { calls } = setup();
    const { result, queryClient } = renderHookWithProviders(() => ({
      project: useProject(ID),
      endpoints: useProjectEndpointsInfinite(ID),
      index: useResourceIndex(),
      update: useUpdateProject(ID),
    }));
    await waitFor(() => expect(result.current.index.isLoading).toBe(false));
    await waitFor(() => expect(result.current.endpoints.data).toBeDefined());
    const lists = count(calls, "GET", "/api/v1/projects");
    const endpoints = count(calls, "GET", `${DETAIL}/endpoints`);
    const destinations = count(calls, "GET", `${DETAIL}/destinations`);

    await act(() => result.current.update.mutateAsync({ name: "Payments EU" }));

    expect(queryClient.getQueryData(queryKeys.projects.detail(ID))).toEqual(renamed);
    await waitFor(() => expect(count(calls, "GET", "/api/v1/projects")).toBe(lists + 1));
    expect(count(calls, "GET", `${DETAIL}/endpoints`)).toBe(endpoints);
    expect(count(calls, "GET", `${DETAIL}/destinations`)).toBe(destinations);
  });

  it("ignores a read that was running during the PATCH", async () => {
    let slow = false;
    stubFetch({
      [`GET ${DETAIL}`]: () => ({ json: paymentsProject, delayMs: slow ? 50 : 0 }),
      [`PATCH ${DETAIL}`]: { json: renamed },
    });
    const { result } = renderHookWithProviders(() => ({
      project: useProject(ID),
      update: useUpdateProject(ID),
    }));
    await waitFor(() => expect(result.current.project.data).toBeDefined());

    slow = true;
    act(() => void result.current.project.refetch());
    await act(() => result.current.update.mutateAsync({ name: "Payments EU" }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 80)));

    expect(result.current.project.data?.name).toBe("Payments EU");
  });

  it("does not poll while Live is on", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { calls } = setup();
    const { result } = renderHookWithProviders(() => ({
      list: useProjectsInfinite(),
      endpoints: useProjectEndpointsInfinite(ID),
    }));
    await waitFor(() => expect(result.current.endpoints.data).toBeDefined());
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(calls).toHaveLength(2);
  });
});

describe("link check", () => {
  const linksPath = (id: string) => `/api/v1/endpoints/${id}/destinations`;
  const linkCalls = (calls: StubCall[]) =>
    calls.filter((call) => call.path.startsWith("/api/v1/endpoints/"));
  const endpoint = (n: number) => ({ ...activeEndpoint, id: `ep-${n}` });

  it("asks nothing until both resources exist", async () => {
    const { calls } = stubFetch({
      [`GET ${DETAIL}/endpoints`]: { json: endpointsPage([activeEndpoint]) },
      [`GET ${DETAIL}/destinations`]: { json: destinationsPage([]) },
    });
    const { result } = renderHookWithProviders(() => useSetupProgress(ID));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.steps.find((step) => step.current)?.id).toBe("destination");
    expect(linkCalls(calls)).toHaveLength(0);
  });

  it("checks at most five endpoints and no revoked one", async () => {
    const endpoints = [revokedEndpoint, ...[1, 2, 3, 4, 5, 6].map(endpoint)];
    const { calls } = stubFetch({
      [`GET ${DETAIL}/endpoints`]: { json: endpointsPage(endpoints) },
      [`GET ${DETAIL}/destinations`]: { json: destinationsPage([activeDestination]) },
      ...Object.fromEntries(
        endpoints.map(({ id }) => [`GET ${linksPath(id)}`, { json: destinationsPage([]) }]),
      ),
    });
    const { result } = renderHookWithProviders(() => useSetupProgress(ID));
    await waitFor(() => expect(linkCalls(calls)).toHaveLength(5));
    await waitFor(() => expect(result.current.pending).toBe(false));

    expect(linkCalls(calls).map((call) => call.path)).toEqual(
      [1, 2, 3, 4, 5].map((n) => linksPath(`ep-${n}`)),
    );
    // A sixth endpoint was left out, so "not linked" can't be claimed.
    expect(result.current.steps.find((step) => step.id === "link")?.state).toBe("unknown");
  });
});
