import { act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLive } from "@/features/live/live-context";
import {
  activeDestination,
  deadLetterDelivery,
  eventDetail,
  eventDetailSample,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { problemBody, stubFetch, type StubHandler } from "@/test/fetch";
import { renderHookWithProviders } from "@/test/render";
import { seedSession, TEST_KEY } from "@/test/session";
import { useDownloadEventBody, useEventDetail, useReplayEvent } from "./use-event-detail";

const ID = eventDetailSample.id;
const PATH = `GET /api/v1/events/${ID}`;
const pending = { ...successfulReplayDelivery, status: "pending" as const, completed_at: null };
const openEvent = eventDetail({ deliveries: [deadLetterDelivery, pending] });

beforeEach(() => seedSession());
afterEach(() => vi.useRealTimers());

function setup(handler: StubHandler) {
  const stub = stubFetch({ [PATH]: handler });
  const polls = () => stub.calls.filter((c) => c.method === "GET" && c.path.endsWith(ID)).length;
  return { ...stub, polls };
}

function useDetailWithLive(id: string) {
  return { detail: useEventDetail(id), live: useLive() };
}

describe("useEventDetail", () => {
  it("polls about every 2 s while a delivery is open, then stops", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const { polls } = setup(() => ({ json: ++call < 3 ? openEvent : eventDetailSample }));
    const { result } = renderHookWithProviders(() => useDetailWithLive(ID));

    await waitFor(() => expect(result.current.detail.isSuccess).toBe(true));
    expect(polls()).toBe(1);
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(polls()).toBe(2);
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(polls()).toBe(3);
    // The third answer is all terminal: no more requests.
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(polls()).toBe(3);
  });

  it("does not poll while Live is off, and resumes when it is on again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { polls } = setup({ json: openEvent });
    const { result } = renderHookWithProviders(() => useDetailWithLive(ID));
    await waitFor(() => expect(result.current.detail.isSuccess).toBe(true));

    act(() => result.current.live.setLive(false));
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(polls()).toBe(1);

    act(() => result.current.live.setLive(true));
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(polls()).toBeGreaterThan(1);
  });

  it("stops polling on a 404", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const { polls } = setup(() =>
      ++call === 1 ? { json: openEvent } : { status: 404, problem: problemBody(404, "gone") },
    );
    const { result } = renderHookWithProviders(() => useDetailWithLive(ID));
    await waitFor(() => expect(result.current.detail.isSuccess).toBe(true));

    await act(() => vi.advanceTimersByTimeAsync(2100));
    await waitFor(() => expect(result.current.detail.isError).toBe(true));
    const after404 = polls();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(polls()).toBe(after404);
    // The loaded data stays in the cache for the page to override.
    expect(result.current.detail.data).toBeDefined();
  });

  it("sends no request for an invalid id", async () => {
    const stub = stubFetch({});
    const { result } = renderHookWithProviders(() => useEventDetail("not-a-uuid"));
    await act(() => Promise.resolve());
    expect(result.current.fetchStatus).toBe("idle");
    expect(stub.calls).toHaveLength(0);
  });
});

describe("useDownloadEventBody", () => {
  it("fetches with the auth header and saves under the built filename", async () => {
    const stub = stubFetch({ [`GET /api/v1/events/${ID}/body`]: { text: '{"a":1}' } });
    const created: Blob[] = [];
    const revoked: string[] = [];
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    URL.createObjectURL = (blob: Blob | MediaSource) => (created.push(blob as Blob), "blob:test");
    URL.revokeObjectURL = (url: string) => void revoked.push(url);
    const downloads: string[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });

    const { result } = renderHookWithProviders(() => useDownloadEventBody(ID));
    await act(() => result.current.mutateAsync({ contentType: "application/json" }));

    expect(stub.calls).toHaveLength(1);
    expect(stub.calls[0]!.headers.get("Authorization")).toBe(`Bearer ${TEST_KEY}`);
    expect(downloads).toEqual([`${ID}.json`]);
    expect(created).toHaveLength(1);
    expect(revoked).toEqual(["blob:test"]);
    click.mockRestore();
    URL.createObjectURL = original.create;
    URL.revokeObjectURL = original.revoke;
  });

  it("invalidates the detail on a 404", async () => {
    stubFetch({
      [`GET /api/v1/events/${ID}/body`]: {
        status: 404,
        problem: problemBody(404, "Event not found."),
      },
    });
    const { result, queryClient } = renderHookWithProviders(() => useDownloadEventBody(ID));
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await act(() => result.current.mutateAsync({ contentType: null }).catch(() => undefined));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["events", "detail", ID] });
  });
});

describe("useReplayEvent", () => {
  it("sends exactly the destination id and refreshes the event and lists", async () => {
    const stub = stubFetch({
      [`POST /api/v1/events/${ID}/replay`]: { status: 201, json: pending },
    });
    const { result, queryClient } = renderHookWithProviders(() => useReplayEvent(ID));
    queryClient.setQueryData(["events", "detail", ID], eventDetailSample);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await act(() => result.current.mutateAsync({ destinationId: activeDestination.id }));

    expect(JSON.parse(stub.calls[0]!.body!)).toEqual({ destination_id: activeDestination.id });
    const cached = queryClient.getQueryData<typeof eventDetailSample>(["events", "detail", ID]);
    expect(cached?.deliveries.at(-1)?.id).toBe(pending.id);
    const keys = invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    expect(keys).toContainEqual(["events", "detail", ID]);
    expect(keys).toContainEqual(["events", "list"]);
    expect(keys).toContainEqual(["deliveries", "list"]);
  });
});
