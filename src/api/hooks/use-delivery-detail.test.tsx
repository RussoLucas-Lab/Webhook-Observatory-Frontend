import { act, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLive } from "@/features/live/live-context";
import {
  cancelledDelivery,
  eventDetailSample,
  inProgressAttempt,
  retryScheduledDelivery,
  successAttempt,
} from "@/test/fixtures";
import { problemBody, stubFetch, type StubHandler, type StubResponse } from "@/test/fetch";
import { renderHookWithProviders } from "@/test/render";
import { seedSession } from "@/test/session";
import {
  useCancelDelivery,
  useDelivery,
  useDeliveryAttempts,
  useLoadEventForReplay,
} from "./use-delivery-detail";

const open = retryScheduledDelivery;
const ID = open.id;
const PATH = `/api/v1/deliveries/${ID}`;
const DETAIL = `GET ${PATH}`;
const ATTEMPTS = `GET ${PATH}/attempts`;
const CANCEL = `POST ${PATH}/cancel`;
const EVENT = `GET /api/v1/events/${open.event_id}`;
const done = {
  ...open,
  status: "succeeded" as const,
  updated_at: "2026-12-10T14:26:00.000000Z",
  completed_at: "2026-12-10T14:26:00.000000Z",
};
const running = { json: { items: [inProgressAttempt] } };
const finished = { json: { items: [successAttempt] } };

beforeEach(() => seedSession());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup(routes: Record<string, StubHandler>) {
  const stub = stubFetch(routes);
  const count = (key: string) => stub.calls.filter((c) => `${c.method} ${c.path}` === key).length;
  return { ...stub, count };
}

function useDetail() {
  const delivery = useDelivery(ID);
  const attempts = useDeliveryAttempts(delivery.data);
  // Read during render, as a component would: TanStack only re-renders for tracked fields.
  const { data, isError } = delivery;
  return { delivery, attempts, data, isError, items: attempts.data?.items, live: useLive() };
}

const tick = (ms = 2100) => act(() => vi.advanceTimersByTimeAsync(ms));

/** A handler that answers when the test says so. */
function deferred() {
  let resolve!: (response: StubResponse) => void;
  const promise = new Promise<StubResponse>((done) => (resolve = done));
  return { handler: () => promise, resolve };
}

describe("useDelivery and useDeliveryAttempts", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));

  it("polls both about every 2 s while the delivery is open", async () => {
    const { count } = setup({ [DETAIL]: { json: open }, [ATTEMPTS]: running });
    renderHookWithProviders(useDetail);
    await waitFor(() => expect(count(ATTEMPTS)).toBe(1));
    await tick();
    expect(count(DETAIL)).toBe(2);
    expect(count(ATTEMPTS)).toBe(2);
  });

  it.each(["succeeded", "dead_letter", "cancelled"] as const)(
    "stops once the delivery is %s, after one more attempts request",
    async (status) => {
      let call = 0;
      const { count } = setup({
        [DETAIL]: () => ({ json: ++call === 1 ? open : { ...done, status } }),
        [ATTEMPTS]: () => (call === 1 ? running : finished),
      });
      const { result } = renderHookWithProviders(useDetail);
      await waitFor(() => expect(count(ATTEMPTS)).toBe(1));

      await tick();
      await waitFor(() => expect(result.current.delivery.data?.status).toBe(status));
      await waitFor(() => expect(result.current.attempts.data?.items[0]?.outcome).toBe("success"));
      const after = { detail: count(DETAIL), attempts: count(ATTEMPTS) };
      await tick(10_000);
      expect(count(DETAIL)).toBe(after.detail);
      expect(count(ATTEMPTS)).toBe(after.attempts);
    },
  );

  it.each([false, true])(
    "discards an attempts request in flight at the transition (first load: %s)",
    async (firstLoad) => {
      const stale = deferred();
      let deliveries = 0;
      let attempts = 0;
      const staleCall = firstLoad ? 1 : 2;
      const { count } = setup({
        [DETAIL]: () => ({ json: ++deliveries === 1 ? open : done }),
        [ATTEMPTS]: () => {
          attempts += 1;
          if (attempts === staleCall) return stale.handler();
          return attempts < staleCall ? running : finished;
        },
      });
      const { result } = renderHookWithProviders(useDetail);
      await waitFor(() => expect(count(ATTEMPTS)).toBe(1));
      if (!firstLoad) {
        await waitFor(() => expect(result.current.attempts.isSuccess).toBe(true));
        void result.current.attempts.refetch();
        await waitFor(() => expect(count(ATTEMPTS)).toBe(2));
      }

      await tick();
      await waitFor(() => expect(result.current.attempts.data?.items[0]?.outcome).toBe("success"));
      await act(async () => stale.resolve(running));
      expect(result.current.attempts.data?.items[0]?.outcome).toBe("success");
    },
  );

  it("never requests the attempts of a missing delivery", async () => {
    const { count } = setup({ [DETAIL]: { status: 404, problem: problemBody(404, "gone") } });
    const { result } = renderHookWithProviders(useDetail);
    await waitFor(() => expect(result.current.delivery.isError).toBe(true));
    await tick(10_000);
    expect(count(DETAIL)).toBe(1);
    expect(count(ATTEMPTS)).toBe(0);
  });

  it("stops polling on a 404 from a refetch", async () => {
    let call = 0;
    const { count } = setup({
      [DETAIL]: () =>
        ++call === 1 ? { json: open } : { status: 404, problem: problemBody(404, "gone") },
      [ATTEMPTS]: running,
    });
    const { result } = renderHookWithProviders(useDetail);
    await waitFor(() => expect(count(ATTEMPTS)).toBe(1));
    await tick();
    await waitFor(() => expect(result.current.delivery.isError).toBe(true));
    const after = count(DETAIL);
    await tick(10_000);
    expect(count(DETAIL)).toBe(after);
  });

  it("does not poll while Live is off, and resumes when it is on again", async () => {
    const { count } = setup({ [DETAIL]: { json: open }, [ATTEMPTS]: running });
    const { result } = renderHookWithProviders(useDetail);
    await waitFor(() => expect(count(ATTEMPTS)).toBe(1));

    act(() => result.current.live.setLive(false));
    await tick(10_000);
    expect(count(DETAIL)).toBe(1);
    expect(count(ATTEMPTS)).toBe(1);

    act(() => result.current.live.setLive(true));
    await tick();
    expect(count(DETAIL)).toBeGreaterThan(1);
    expect(count(ATTEMPTS)).toBeGreaterThan(1);
  });

  it("sends nothing for an invalid id", async () => {
    const { calls } = setup({});
    const { result } = renderHookWithProviders(() => useDelivery("nope"));
    await act(() => Promise.resolve());
    expect(result.current.fetchStatus).toBe("idle");
    expect(calls).toHaveLength(0);
  });
});

describe("useCancelDelivery", () => {
  const cancelled = { ...cancelledDelivery, id: ID, event_id: open.event_id };
  const use = () => ({ delivery: useDelivery(ID), cancel: useCancelDelivery(open) });
  const failure = (status: number) => ({ status, problem: problemBody(status, "Nope.") });

  async function loaded(routes: Record<string, StubHandler>) {
    const stub = setup(routes);
    const app = renderHookWithProviders(use);
    await waitFor(() => expect(app.result.current.delivery.isSuccess).toBe(true));
    const invalidate = vi.spyOn(app.queryClient, "invalidateQueries");
    const run = () => act(() => app.result.current.cancel.mutateAsync().catch(() => undefined));
    const keys = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey);
    return { ...stub, ...app, run, keys };
  }

  it("sends one POST without a body and refreshes everything that shows the delivery", async () => {
    let status: unknown = open;
    const app = await loaded({
      [DETAIL]: () => ({ json: status }),
      [CANCEL]: () => ((status = cancelled), { json: cancelled }),
    });
    await app.run();

    const posts = app.calls.filter((c) => c.method === "POST");
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toBeUndefined();
    await waitFor(() => expect(app.result.current.delivery.data?.status).toBe("cancelled"));
    expect(app.keys()).toEqual([
      ["deliveries", "detail", ID],
      ["events", "detail", open.event_id],
      ["events", "list"],
      ["deliveries", "list"],
    ]);
  });

  it("is not overwritten by a poll that was already in flight", async () => {
    const stale = deferred();
    let gets = 0;
    const app = await loaded({
      [DETAIL]: () => {
        gets += 1;
        if (gets === 2) return stale.handler();
        return { json: gets === 1 ? open : cancelled };
      },
      [CANCEL]: { json: cancelled },
    });
    void app.result.current.delivery.refetch();
    await waitFor(() => expect(app.count(DETAIL)).toBe(2));

    await app.run();
    await act(async () => stale.resolve({ json: open }));
    await waitFor(() => expect(app.result.current.delivery.data?.status).toBe("cancelled"));
  });

  it.each([404, 409])("refetches the delivery and the lists on a %i", async (status) => {
    const app = await loaded({ [DETAIL]: { json: open }, [CANCEL]: failure(status) });
    await app.run();
    expect(app.keys()).toEqual([
      ["deliveries", "detail", ID],
      ["deliveries", "list"],
    ]);
  });

  it("refetches the delivery and the lists on a network error", async () => {
    const app = await loaded({ [DETAIL]: { json: open }, [CANCEL]: { networkError: true } });
    await app.run();
    expect(app.keys()).toEqual([
      ["deliveries", "detail", ID],
      ["deliveries", "list"],
    ]);
  });

  it("leaves the delivery alone on a 500, without a toast", async () => {
    const error = vi.spyOn(toast, "error");
    const app = await loaded({ [DETAIL]: { json: open }, [CANCEL]: failure(500) });
    await app.run();
    expect(app.keys()).toEqual([]);
    expect(error).not.toHaveBeenCalled();
  });
});

describe("useLoadEventForReplay", () => {
  const use = () => useLoadEventForReplay(open);

  it("sends no request for a cached event", async () => {
    const { calls } = setup({});
    const app = renderHookWithProviders(use);
    app.queryClient.setQueryData(["events", "detail", open.event_id], eventDetailSample);
    await act(() => app.result.current.mutateAsync());
    expect(calls).toHaveLength(0);
  });

  it("invalidates the delivery on a 404, without a toast", async () => {
    setup({ [EVENT]: { status: 404, problem: problemBody(404, "gone") } });
    const error = vi.spyOn(toast, "error");
    const app = renderHookWithProviders(use);
    const invalidate = vi.spyOn(app.queryClient, "invalidateQueries");
    await act(() => app.result.current.mutateAsync().catch(() => undefined));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["deliveries", "detail", ID] });
    expect(error).not.toHaveBeenCalled();
  });

  it("shows one toast for other errors", async () => {
    setup({
      [EVENT]: {
        status: 500,
        problem: problemBody(500, "Boom."),
        headers: { "X-Request-ID": "req-5" },
      },
    });
    const error = vi.spyOn(toast, "error");
    const app = renderHookWithProviders(use);
    await act(() => app.result.current.mutateAsync().catch(() => undefined));
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Boom.", { description: expect.anything() });
  });
});
