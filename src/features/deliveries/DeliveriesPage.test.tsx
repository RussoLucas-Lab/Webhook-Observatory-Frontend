import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { components } from "@/api/schema";
import { DESTINATIONS, EVENT, failure, keys, list, PROJECT, project } from "@/test/delivery";
import { stubFetch, type StubCall, type StubHandler, type StubResponse } from "@/test/fetch";
import {
  activeDestination,
  cancelledDelivery,
  deadLetterDelivery,
  deliveriesPage,
  deliveryItem,
  disabledDestination,
  eventDetailSample,
  pendingDelivery,
  processingDelivery,
  retryScheduledDelivery,
  statsOverview,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
import "./DeliveriesPage";

type Delivery = components["schemas"]["DeliveryRead"];

const LIST = "GET /api/v1/deliveries";
const STATS = "GET /api/v1/stats/overview";
const at = (minute: number) => `2026-12-10T15:${String(minute).padStart(2, "0")}:00.000000Z`;
const row = (n: number, overrides: Partial<Delivery> = {}) =>
  deliveryItem(n, at(n), { event_id: eventDetailSample.id, ...overrides });
const waiting = (n: number, overrides: Partial<Delivery> = {}) =>
  row(n, { status: "retry_scheduled", completed_at: null, ...overrides });

beforeEach(() => seedSession());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const params = (call: StubCall) => new URLSearchParams(call.search);

interface Options {
  route?: string;
  rows?: Delivery[];
  /** Overrides the list handler. */
  deliveries?: StubHandler;
  stats?: StubHandler;
  routes?: Record<string, StubHandler>;
}

function setup({ route = "/deliveries", rows = [], deliveries, stats, routes }: Options = {}) {
  // Mutable: polls and refetches see what the test puts here.
  const data = { rows };
  const user = userEvent.setup(
    vi.isFakeTimers() ? { advanceTimers: (ms) => vi.advanceTimersByTime(ms) } : {},
  );
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": list([project]),
    [`GET /api/v1/projects/${PROJECT}/endpoints`]: list([]),
    [DESTINATIONS]: list([activeDestination, disabledDestination]),
    [`GET /api/v1/endpoints/${eventDetailSample.endpoint_id}/destinations`]: list([]),
    [STATS]: stats ?? { json: statsOverview },
    [LIST]:
      deliveries ??
      ((call) => {
        const status = params(call).get("status");
        return {
          json: deliveriesPage(data.rows.filter((d) => !status || d.status === status)),
        };
      }),
    ...routes,
  });
  const app = renderApp({ route });
  const listCalls = () => stub.calls.filter((c) => `${c.method} ${c.path}` === LIST);
  const count = (name: string) => stub.calls.filter((c) => `${c.method} ${c.path}` === name).length;
  return { ...app, ...stub, data, user, listCalls, count };
}

const tab = (name: RegExp | string) => screen.findByRole("tab", { name });
const openButtons = () => screen.queryAllByRole("button", { name: /^Open delivery to/ });
const rows = async (length: number) => {
  await waitFor(() => expect(openButtons()).toHaveLength(length));
  return openButtons();
};
const tableRows = () => screen.getAllByRole("row").slice(1);
const cancelButtons = () => screen.queryAllByRole("button", { name: /^Cancel delivery to/ });
const replayButtons = () => screen.getAllByRole("button", { name: /^Replay event/ });
const search = (app: ReturnType<typeof setup>) => app.router.state.location.search;
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const fakeTimers = () => vi.useFakeTimers({ shouldAdvanceTime: true });

describe("tabs and filters", () => {
  it("sends the status of the selected tab, and none for All", async () => {
    const app = setup();
    await screen.findByText("No deliveries yet");
    for (const [name, status] of [
      ["Pending", "pending"],
      ["Processing", "processing"],
      ["Retry scheduled", "retry_scheduled"],
      ["Succeeded", "succeeded"],
      [/^Dead letter/, "dead_letter"],
      ["Cancelled", "cancelled"],
    ] as const) {
      await app.user.click(await tab(name));
      await waitFor(() => expect(params(app.listCalls().at(-1)!).get("status")).toBe(status));
    }
    await app.user.click(await tab("All"));
    expect(search(app)).toBe("");
    expect(params(app.listCalls()[0]!).has("status")).toBe(false);
  });

  it("moves with the arrows without selecting", async () => {
    const app = setup();
    (await tab("All")).focus();
    await app.user.keyboard("{ArrowRight}{ArrowRight}");
    expect(search(app)).toBe("");
    await app.user.keyboard("{Enter}");
    expect(search(app)).toBe("?status=processing");
    await waitFor(() => expect(app.listCalls()).toHaveLength(2));
    expect(app.listCalls().map((c) => params(c).get("status"))).toEqual([null, "processing"]);
  });

  it("restores the tab on Back", async () => {
    const app = setup();
    await app.user.click(await tab(/^Dead letter/));
    await act(() => app.router.navigate(-1));
    expect(await tab("All")).toHaveAttribute("aria-selected", "true");
  });

  it("applies a deep link to the tab, the chip and the first request", async () => {
    const app = setup({
      route: `/deliveries?status=dead_letter&destination_id=${activeDestination.id}`,
    });
    expect(await tab(/^Dead letter/)).toHaveAttribute("aria-selected", "true");
    expect(
      await screen.findByRole("button", { name: "Remove destination filter" }),
    ).toBeInTheDocument();
    const sent = params(app.listCalls()[0]!);
    expect(sent.get("status")).toBe("dead_letter");
    expect(sent.get("destination_id")).toBe(activeDestination.id);
  });

  it("drops invalid URL values", async () => {
    const app = setup({ route: "/deliveries?status=paused&event_id=abc" });
    await screen.findByText("No deliveries yet");
    expect(search(app)).toBe("");
    expect(screen.queryByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
    expect([...params(app.listCalls()[0]!).keys()]).toEqual(["limit"]);
  });

  it("filters by a destination from the menu", async () => {
    const app = setup();
    await screen.findByText("No deliveries yet");
    await app.user.click(screen.getByRole("button", { name: "Destination" }));
    await app.user.click(await screen.findByRole("menuitem", { name: /Analytics \(disabled\)/ }));
    expect(search(app)).toBe(`?destination_id=${disabledDestination.id}`);
    expect(screen.getByRole("button", { name: "Remove destination filter" })).toBeInTheDocument();
  });

  it("accepts a full event id and rejects a short one", async () => {
    const app = setup();
    const input = await screen.findByRole("textbox", { name: "Event id" });
    await app.user.type(input, "8f3a2c1d{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the full event id.");
    expect(input).toHaveAccessibleDescription("Enter the full event id.");
    expect(search(app)).toBe("");
    expect(app.listCalls()).toHaveLength(1);

    await app.user.clear(input);
    await app.user.type(input, `  ${eventDetailSample.id}  {Enter}`);
    expect(search(app)).toBe(`?event_id=${eventDetailSample.id}`);
    expect(input).toHaveValue("");
    expect(screen.getByText("a80f3c21")).toBeInTheDocument();
  });

  it("keeps the tab on Clear all", async () => {
    const app = setup({
      route: `/deliveries?status=dead_letter&destination_id=${activeDestination.id}&event_id=${eventDetailSample.id}`,
    });
    await app.user.click(await screen.findByRole("button", { name: "Clear all" }));
    expect(search(app)).toBe("?status=dead_letter");
  });
});

describe("dead-letter count", () => {
  const counted = "Dead letter, 9 created in the last 7 days";

  it("shows only on Dead letter", async () => {
    setup();
    expect(await tab(counted)).toHaveTextContent("9 · 7d");
    for (const other of screen.getAllByRole("tab")) {
      if (other.getAttribute("aria-label") !== counted) {
        expect(other).not.toHaveTextContent("7d");
      }
    }
  });

  it("is restricted to the filtered destination", async () => {
    const app = setup({ route: `/deliveries?destination_id=${activeDestination.id}` });
    await tab(counted);
    const call = app.calls.find((c) => c.path === "/api/v1/stats/overview")!;
    expect(params(call).get("destination_id")).toBe(activeDestination.id);
  });

  it("is hidden at zero", async () => {
    const zero = { ...statsOverview.deliveries.by_status, dead_letter: 0 };
    const app = setup({
      stats: {
        json: {
          ...statsOverview,
          deliveries: { ...statsOverview.deliveries, by_status: zero },
        },
      },
    });
    await screen.findByText("No deliveries yet");
    await waitFor(() => expect(app.count(STATS)).toBe(1));
    expect(screen.getByRole("tab", { name: "Dead letter" })).not.toHaveTextContent("7d");
  });

  it("is not requested with an event filter", async () => {
    const app = setup({ route: `/deliveries?event_id=${eventDetailSample.id}` });
    await screen.findByText("No deliveries match these filters");
    expect(app.count(STATS)).toBe(0);
  });

  it("fails silently", async () => {
    const app = setup({ rows: [row(1)], stats: failure(500, "Stats broke.") });
    await rows(1);
    await waitFor(() => expect(app.count(STATS)).toBeGreaterThan(0));
    expect(screen.getByRole("tab", { name: "Dead letter" })).toBeInTheDocument();
    expect(screen.queryByText("Stats broke.")).not.toBeInTheDocument();
  });
});

describe("rows", () => {
  const all = [
    pendingDelivery,
    processingDelivery,
    retryScheduledDelivery,
    successfulReplayDelivery,
    deadLetterDelivery,
    cancelledDelivery,
  ];

  it("shows every status, offering Cancel only for pending and retry scheduled", async () => {
    setup({ rows: all });
    await rows(6);
    await screen.findByRole("button", { name: /Open delivery to Billing, Pending/ });
    expect(replayButtons()).toHaveLength(6);
    expect(cancelButtons()).toHaveLength(2);
    expect(screen.getAllByText("replay")).toHaveLength(1);
    expect(screen.getByText("timeout")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Next / done" })).toBeInTheDocument();
    expect(screen.getByText("in progress")).toBeInTheDocument();
  });

  it("shows paused without a countdown", async () => {
    setup({ rows: [{ ...retryScheduledDelivery, destination_id: disabledDestination.id }] });
    await screen.findByRole("button", { name: /Analytics, Paused — destination disabled/ });
    expect(screen.getByText("paused")).toBeInTheDocument();
    expect(screen.queryByText(/retry in/)).not.toBeInTheDocument();
    expect(cancelButtons()).toHaveLength(1);
  });

  it("falls back for an unknown error code and destination", async () => {
    setup({
      rows: [
        row(1, {
          destination_id: "99999999-0000-4000-8000-000000000009",
          last_error_code: "something_new",
        }),
      ],
    });
    expect(await screen.findByText("something_new")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Open delivery to 99999999/ })).toBeInTheDocument();
  });
});

describe("opening a delivery", () => {
  const open = row(1, { status: "dead_letter" });
  const detail = (delivery: Delivery): Record<string, StubHandler> => ({
    [keys(delivery.id).detail]: { json: delivery },
    [keys(delivery.id).attempts]: { json: { items: [] } },
  });
  const sheet = () => screen.queryByRole("dialog", { name: "Delivery d9000000" });

  it("opens the sheet from the keyboard, keeping the tab, and returns to the row", async () => {
    const app = setup({
      route: "/deliveries?status=dead_letter",
      rows: [open],
      routes: detail(open),
    });
    const [main] = await rows(1);
    main!.focus();
    await app.user.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "Delivery d9000000" });
    expect(search(app)).toBe(`?status=dead_letter&delivery=${open.id}`);

    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(() => expect(openButtons()[0]).toHaveFocus());
    expect(search(app)).toBe("?status=dead_letter");
  });

  it("shows no level 1 heading for a missing delivery inside the sheet", async () => {
    setup({
      route: `/deliveries?delivery=${open.id}`,
      rows: [open],
      routes: {
        [keys(open.id).detail]: failure(404, "Delivery not found."),
        [keys(open.id).attempts]: failure(404, "Delivery not found."),
      },
    });
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Delivery not found")).toBeInTheDocument();
    expect(within(dialog).queryAllByRole("heading", { level: 1 })).toHaveLength(0);
  });

  it("does not open from the event link or the copy button", async () => {
    const app = setup({
      rows: [open],
      routes: { [EVENT]: { json: eventDetailSample }, ...detail(open) },
    });
    await rows(1);
    await app.user.click(screen.getByRole("button", { name: "Copy event id a80f3c21" }));
    expect(sheet()).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("link", { name: "Event a80f3c21" }));
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe(`/events/${eventDetailSample.id}`),
    );
    expect(app.count(keys(open.id).detail)).toBe(0);
  });

  it("follows the sheet's data, and focuses the tab when the row is gone", async () => {
    const pending = waiting(1, { status: "pending" });
    const done = { ...pending, status: "succeeded" as const, updated_at: at(30) };
    const app = setup({
      route: "/deliveries?status=pending",
      rows: [pending],
      routes: detail(done),
    });
    await app.user.click((await rows(1))[0]!);
    await screen.findByRole("dialog", { name: "Delivery d9000000" });
    await screen.findByText("No pending deliveries");

    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(async () => expect(await tab("Pending")).toHaveFocus());
  });
});

describe("live", () => {
  const route = "/deliveries?status=retry_scheduled";

  it("highlights new rows and drops the ones that left the tab", async () => {
    fakeTimers();
    const app = setup({ route, rows: [waiting(1)] });
    await rows(1);
    expect(tableRows()[0]).not.toHaveAttribute("data-new");

    app.data.rows = [waiting(2, { destination_id: disabledDestination.id })];
    await advance(4000);
    await screen.findByRole("button", { name: /^Open delivery to Analytics/ });
    expect(openButtons()).toHaveLength(1);
    expect(tableRows()[0]).toHaveAttribute("data-new");
    await advance(2600);
    expect(tableRows()[0]).not.toHaveAttribute("data-new");
  });

  it("keeps the loaded pages", { timeout: 20_000 }, async () => {
    fakeTimers();
    // A full first page: rows below it are not covered by the poll.
    const first = Array.from({ length: 50 }, (_, i) => row(59 - i));
    const app = setup({
      deliveries: (call) => ({
        json: params(call).get("cursor") ? deliveriesPage([row(1)]) : deliveriesPage(first, "c2"),
      }),
    });
    await rows(50);
    await app.user.click(screen.getByRole("button", { name: "Load more" }));
    await rows(51);
    const sent = app.listCalls().length;
    await advance(4000);
    expect(app.listCalls()).toHaveLength(sent + 1);
    expect(params(app.listCalls().at(-1)!).has("cursor")).toBe(false);
    expect(openButtons()).toHaveLength(51);
  });

  it("sends nothing with Live off", async () => {
    fakeTimers();
    const app = setup({ rows: [row(1)] });
    await rows(1);
    await app.user.click(screen.getByRole("button", { name: /^Live/ }));
    await advance(20_000);
    expect(app.listCalls()).toHaveLength(1);
  });

  it("offers Show latest on a gap", async () => {
    fakeTimers();
    const app = setup({ rows: [row(1)] });
    await rows(1);
    app.data.rows = Array.from({ length: 50 }, (_, i) => deliveryItem(100 + i, at(59 - (i % 50))));
    await advance(4000);
    await screen.findByText("More new deliveries arrived than fit in one page.");
    expect(openButtons()).toHaveLength(1);

    await app.user.click(screen.getByRole("button", { name: "Show latest" }));
    await rows(50);
    expect(screen.queryByRole("button", { name: "Show latest" })).not.toBeInTheDocument();
  });
});

describe("cancel from a row", () => {
  const target = waiting(1);
  const cancelled = { ...target, status: "cancelled" as const, updated_at: at(30) };
  const { detail, attempts, cancel } = keys(target.id);

  function setupCancel(route: string, response?: StubResponse) {
    let current: Delivery = target;
    const app = setup({
      route,
      rows: [target],
      routes: {
        [detail]: () => ({ json: current }),
        [attempts]: { json: { items: [] } },
        [cancel]: () => {
          if (response) return response;
          current = cancelled;
          app.data.rows = [cancelled];
          return { json: cancelled };
        },
      },
    });
    const claim = () => {
      current = { ...target, status: "processing", updated_at: at(20) };
      app.data.rows = [current];
    };
    return { ...app, claim };
  }

  const openDialog = async (app: ReturnType<typeof setup>) => {
    await app.user.click(await screen.findByRole("button", { name: /^Cancel delivery to/ }));
    return screen.findByRole("alertdialog");
  };
  const confirm = (app: ReturnType<typeof setup>, dialog: HTMLElement) =>
    app.user.click(within(dialog).getByRole("button", { name: "Cancel delivery" }));
  const closed = () =>
    waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());

  it("returns the focus to the button when dismissed", async () => {
    const app = setupCancel("/deliveries");
    await openDialog(app);
    await app.user.keyboard("{Escape}");
    await closed();
    await waitFor(() => expect(cancelButtons()[0]).toHaveFocus());
  });

  it("stops following the delivery once dismissed", async () => {
    fakeTimers();
    const app = setupCancel("/deliveries");
    await openDialog(app);
    await advance(2000);
    await app.user.keyboard("{Escape}");
    await closed();
    const before = app.count(detail);
    await advance(10_000);
    expect(app.count(detail)).toBe(before);
  });

  it("shows Cancelled in the All tab, without polling", async () => {
    const success = vi.spyOn(toast, "success");
    const app = setupCancel("/deliveries");
    await rows(1);
    await app.user.click(screen.getByRole("button", { name: /^Live/ }));
    await confirm(app, await openDialog(app));
    await closed();
    await screen.findByRole("button", { name: /Billing, Cancelled/ });
    expect(cancelButtons()).toHaveLength(0);
    expect(success).toHaveBeenCalledWith("Delivery cancelled");
    await waitFor(() => expect(replayButtons()[0]).toHaveFocus());
  });

  it("removes the row from a status tab, and focuses the tab", async () => {
    const app = setupCancel("/deliveries?status=retry_scheduled");
    await rows(1);
    await app.user.click(screen.getByRole("button", { name: /^Live/ }));
    await confirm(app, await openDialog(app));
    await closed();
    await screen.findByText("No retry scheduled deliveries");
    await waitFor(async () => expect(await tab("Retry scheduled")).toHaveFocus());
  });

  it("stays open and disabled when the worker claims the delivery", async () => {
    fakeTimers();
    const app = setupCancel("/deliveries?status=retry_scheduled");
    const dialog = await openDialog(app);
    app.claim();
    await advance(4000);
    await screen.findByText("No retry scheduled deliveries");
    expect(dialog).toHaveTextContent("is now processing");
    expect(within(dialog).getByRole("button", { name: "Cancel delivery" })).toBeDisabled();
  });

  it.each([404, 409])("refreshes the list on a %i", async (status) => {
    const app = setupCancel("/deliveries", failure(status, "Nope."));
    const dialog = await openDialog(app);
    const before = app.listCalls().length;
    await confirm(app, dialog);
    await waitFor(() => expect(app.listCalls().length).toBeGreaterThan(before));
  });
});

describe("replay from a row", () => {
  const REPLAY = `POST /api/v1/events/${eventDetailSample.id}/replay`;
  const dead = row(1, { status: "dead_letter" });
  const created = row(2, { status: "pending", is_replay: true, completed_at: null });

  function setupReplay({
    event = { json: eventDetailSample },
    route = "/deliveries",
  }: { event?: StubHandler; route?: string } = {}) {
    const app = setup({
      route,
      rows: [dead],
      routes: {
        [EVENT]: event,
        [REPLAY]: () => {
          app.data.rows = [created, dead];
          return { status: 201, json: created };
        },
      },
    });
    return app;
  }

  const replay = async (app: ReturnType<typeof setup>) => {
    await rows(1);
    await app.user.click(replayButtons()[0]!);
  };
  const dialog = () => screen.findByRole("dialog", { name: "Replay event a80f3c21" });

  it("loads the event only on click and preselects the destination", async () => {
    const app = setupReplay();
    await rows(1);
    expect(app.count(EVENT)).toBe(0);
    await replay(app);
    expect(await within(await dialog()).findByRole("radio", { name: /Billing/ })).toBeChecked();
    expect(app.count(EVENT)).toBe(1);

    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(replayButtons()[0]).toHaveFocus());
  });

  it("is busy while the event loads, and starts only once", async () => {
    const app = setupReplay({ event: { json: eventDetailSample, delayMs: 100 } });
    await replay(app);
    expect(replayButtons()[0]).toHaveAttribute("aria-busy", "true");
    await app.user.click(replayButtons()[0]!);
    await dialog();
    expect(app.count(EVENT)).toBe(1);
  });

  it("toasts and refreshes the list when the event is gone", async () => {
    const error = vi.spyOn(toast, "error");
    const app = setupReplay({ event: failure(404, "Event not found.", "req-7") });
    await replay(app);
    // The loaded pages and the polled head are both refreshed.
    await waitFor(() => expect(app.listCalls().length).toBeGreaterThan(1));
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Event not found.", { description: expect.anything() });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("toasts another failure and lets the user try again", async () => {
    const error = vi.spyOn(toast, "error");
    const app = setupReplay({ event: failure(500, "Boom.") });
    await replay(app);
    await waitFor(() => expect(error).toHaveBeenCalledWith("Boom.", expect.anything()));
    await waitFor(() => expect(replayButtons()[0]).not.toHaveAttribute("aria-disabled"));
    expect(app.listCalls()).toHaveLength(1);
  });

  it("shows the new delivery with Live off", async () => {
    const app = setupReplay();
    await rows(1);
    await app.user.click(screen.getByRole("button", { name: /^Live/ }));
    await replay(app);
    const submit = within(await dialog()).getByRole("button", { name: "Replay" });
    await waitFor(() => expect(submit).toBeEnabled());
    await app.user.click(submit);
    await rows(2);
    expect(screen.getByText("replay")).toBeInTheDocument();
  });
});

describe("states", () => {
  it("shows a skeleton while loading, with the tabs usable", async () => {
    setup({ deliveries: { json: deliveriesPage([]), delayMs: 200 } });
    expect(await screen.findByText("Loading")).toBeInTheDocument();
    expect(await tab("Pending")).toBeEnabled();
    await screen.findByText("No deliveries yet");
  });

  it("has its own copy for an empty dead-letter queue", async () => {
    setup({ route: "/deliveries?status=dead_letter" });
    expect(await screen.findByText("No dead letters")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });

  it("offers Clear filters on an empty filtered list", async () => {
    const app = setup({
      route: `/deliveries?status=succeeded&destination_id=${activeDestination.id}`,
    });
    await app.user.click(await screen.findByRole("button", { name: "Clear filters" }));
    expect(search(app)).toBe("?status=succeeded");
  });

  it("shows the first page error with the request id, and retries", async () => {
    let fail = true;
    const app = setup({
      deliveries: () =>
        fail ? failure(500, "Broken.", "req-1") : { json: deliveriesPage([row(1)]) },
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Broken.");
    expect(alert).toHaveTextContent("req-1");
    fail = false;
    await app.user.click(within(alert).getByRole("button", { name: "Retry" }));
    await rows(1);
  });

  it("keeps the rows when Load more fails", async () => {
    const app = setup({
      deliveries: (call) =>
        params(call).get("cursor")
          ? failure(500, "No more.")
          : { json: deliveriesPage([row(1)], "c2") },
    });
    await rows(1);
    await app.user.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("No more.")).toBeInTheDocument();
    expect(openButtons()).toHaveLength(1);
  });

  it("keeps the rows when a poll fails", async () => {
    fakeTimers();
    let fail = false;
    const app = setup({
      deliveries: () => (fail ? failure(500, "Poll broke.") : { json: deliveriesPage([row(1)]) }),
    });
    await rows(1);
    fail = true;
    await advance(4000);
    expect(app.listCalls().length).toBeGreaterThan(1);
    expect(openButtons()).toHaveLength(1);
    expect(screen.queryByText("Poll broke.")).not.toBeInTheDocument();
  });
});
