import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eventItem, eventsPage, eventSummaries } from "@/test/fixtures";
import { problemBody, stubFetch, type StubCall, type StubHandler } from "@/test/fetch";
import { renderApp } from "@/test/render";
// Preloads the lazy route chunk so the first test does not time out on the import.
import "./EventsPage";
import { seedSession } from "@/test/session";

const [failed, inProgress, binary] = eventSummaries;
const PROJECT = failed!.project_id;
const fresh = eventItem(9, "2026-12-10T15:00:00.000000Z");

const query = (call: StubCall) => new URLSearchParams(call.search);

function setup(events: StubHandler, route = "/events") {
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": { json: { items: [], next_cursor: null } },
    "GET /api/v1/events": events,
  });
  const app = renderApp({ route });
  const eventCalls = () => stub.calls.filter((call) => call.path === "/api/v1/events");
  return { ...app, eventCalls, search: () => app.router.state.location.search };
}

const page = (items = eventSummaries, next: string | null = null): StubHandler => ({
  json: eventsPage(items, next),
});

const rows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
const rowOf = (id: string) =>
  screen.getByRole("link", { name: new RegExp(`^Event ${id.slice(0, 8)},`) }).closest("tr")!;

beforeEach(() => seedSession());
afterEach(() => vi.useRealTimers());

describe("rows", () => {
  it("renders rollups and nullable fields", async () => {
    setup(page());
    await screen.findByRole("table");
    expect(rows()).toHaveLength(3);

    const first = within(rowOf(failed!.id));
    expect(first.getByText("Failed")).toBeInTheDocument();
    expect(first.getByText("1/2")).toBeInTheDocument();
    expect(first.getByText("replayed OK")).toBeInTheDocument();
    expect(first.getByText("evt_1QF8aK2")).toBeInTheDocument();
    expect(first.getByText(failed!.endpoint_id.slice(0, 8))).toBeInTheDocument();

    const second = within(rowOf(inProgress!.id));
    expect(second.getByText("In progress")).toBeInTheDocument();
    expect(second.getAllByText("—")).toHaveLength(3);
    expect(second.getByText("0 B")).toBeInTheDocument();
    expect(rowOf(binary!.id)).toHaveTextContent("application/octet-stream");
  });

  it("renders an unknown rollup value", async () => {
    const odd = {
      ...failed!,
      delivery_summary: { ...failed!.delivery_summary, overall_status: "exploded" as "failed" },
    };
    setup(page([odd]));
    expect(await screen.findByText("exploded")).toBeInTheDocument();
  });

  it("opens an event from the keyboard", async () => {
    const user = userEvent.setup();
    const { router } = setup(page());
    const link = await screen.findByRole("link", { name: /^Event a80f3c21,/ });
    for (let i = 0; i < 30 && document.activeElement !== link; i++) await user.tab();
    expect(link).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(router.state.location.pathname).toBe(`/events/${failed!.id}`));
  });
});

describe("filters and URL", () => {
  it("applies an external id from the editor and reloads from the first page", async () => {
    const user = userEvent.setup();
    const { eventCalls, search } = setup(page());
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.click(await screen.findByRole("menuitem", { name: "External id" }));
    await user.type(await screen.findByLabelText("External id (exact match)"), " evt_1QF8aK2 ");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(search()).toBe("?external_event_id=evt_1QF8aK2");
    await waitFor(() =>
      expect(query(eventCalls().at(-1)!).get("external_event_id")).toBe("evt_1QF8aK2"),
    );
    expect(query(eventCalls().at(-1)!).has("cursor")).toBe(false);
  });

  it("rejects a custom range that ends before it starts", async () => {
    const user = userEvent.setup();
    const { search } = setup(page());
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: "Filter" }));
    await user.click(await screen.findByRole("menuitem", { name: "Time range" }));
    await user.type(await screen.findByLabelText("From (UTC)"), "2026-12-10T10:00");
    await user.type(screen.getByLabelText("To (UTC)"), "2026-12-09T10:00");
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("alert")).toHaveTextContent("From must be earlier than to.");
    expect(search()).toBe("");
  });

  it("removes one chip, then clears all", async () => {
    const user = userEvent.setup();
    const { search } = setup(
      page(),
      `/events?project_id=${PROJECT}&range=24h&delivery_status=failed`,
    );
    await user.click(await screen.findByRole("button", { name: "Remove status filter" }));
    expect(search()).toBe(`?project_id=${PROJECT}&range=24h`);
    await user.click(screen.getByRole("button", { name: "Clear all" }));
    expect(search()).toBe("");
  });

  it("toggles the Failed preset and keeps other filters", async () => {
    const user = userEvent.setup();
    const { search } = setup(page(), `/events?project_id=${PROJECT}`);
    const toggle = await screen.findByRole("button", { name: "Failed" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await user.click(toggle);
    expect(search()).toBe(`?project_id=${PROJECT}&delivery_status=failed`);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    await user.click(toggle);
    expect(search()).toBe(`?project_id=${PROJECT}`);
  });

  it("drops invalid params and shows the short id for an unresolved endpoint", async () => {
    const { search, eventCalls } = setup(
      page(),
      `/events?endpoint_id=${failed!.endpoint_id}&delivery_status=broken`,
    );
    await screen.findByRole("table");
    await waitFor(() => expect(search()).toBe(`?endpoint_id=${failed!.endpoint_id}`));
    expect(screen.getByRole("group", { name: "Filters" })).toHaveTextContent(
      `endpoint:${failed!.endpoint_id.slice(0, 8)}`,
    );
    expect(eventCalls().every((call) => !query(call).has("delivery_status"))).toBe(true);
  });
});

describe("pagination and Live", () => {
  const paged: StubHandler = (call) => ({
    json: query(call).has("cursor")
      ? eventsPage([binary!])
      : eventsPage([failed!, inProgress!], "c2"),
  });

  const tick = () => act(() => vi.advanceTimersByTimeAsync(4100));

  it("loads more with the same window, and polls only the first page", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { eventCalls } = setup(paged, "/events?range=24h");
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    expect(eventCalls()).toHaveLength(2);
    const [first, next] = eventCalls().map(query);
    expect(next!.get("cursor")).toBe("c2");
    expect(next!.get("from")).toBe(first!.get("from"));
    expect(first!.get("limit")).toBe("50");
    expect(rows().some((row) => row.dataset.new)).toBe(false);

    await tick();
    await waitFor(() => expect(eventCalls()).toHaveLength(3));
    expect(query(eventCalls()[2]!).has("cursor")).toBe(false);
    expect(query(eventCalls()[2]!).get("from")).toBe(first!.get("from"));
    expect(rows()).toHaveLength(3);
  });

  it("merges a polled row on top and highlights it for a moment", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let items = [failed!, inProgress!];
    setup(() => ({ json: eventsPage(items) }));
    await screen.findByRole("table");

    items = [fresh, ...items];
    await tick();
    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(rows()[0]).toBe(rowOf(fresh.id));
    expect(rows().map((row) => Boolean(row.dataset.new))).toEqual([true, false, false]);

    await act(() => vi.advanceTimersByTimeAsync(2600));
    expect(rows()[0]!.dataset.new).toBeUndefined();
  });

  it("sends nothing while Live is off", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { eventCalls } = setup(page());
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: /Live/ }));
    await tick();
    await tick();
    expect(eventCalls()).toHaveLength(1);
  });

  it("offers Show latest instead of merging across a gap", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let items = [failed!];
    setup(() => ({ json: eventsPage(items) }));
    await screen.findByRole("table");

    items = Array.from({ length: 50 }, (_, i) =>
      eventItem(100 - i, `2026-12-11T10:00:${String(59 - i).padStart(2, "0")}.000000Z`),
    );
    await tick();
    await user.click(await screen.findByRole("button", { name: "Show latest" }));
    await waitFor(() => expect(rows()).toHaveLength(50));
    expect(screen.queryByRole("button", { name: "Show latest" })).not.toBeInTheDocument();
  });

  it("keeps rows when a poll fails", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let broken = false;
    const { eventCalls } = setup(() =>
      broken ? { status: 500, problem: problemBody(500, "boom") } : { json: eventsPage([failed!]) },
    );
    await screen.findByRole("table");
    broken = true;
    await tick();
    await waitFor(() => expect(eventCalls().length).toBeGreaterThan(1));
    expect(rows()).toHaveLength(1);
    expect(screen.queryByText("Could not load events")).not.toBeInTheDocument();
  });
});

describe("states", () => {
  it("shows the empty state without filters", async () => {
    setup(page([]));
    expect(await screen.findByText("No events yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });

  it("shows the filtered empty state and clears filters", async () => {
    const user = userEvent.setup();
    const { search } = setup(page([]), "/events?delivery_status=failed");
    expect(await screen.findByText("No events match these filters")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(search()).toBe("");
  });

  it("shows the error with its request id and retries", async () => {
    const user = userEvent.setup();
    let broken = true;
    setup(() =>
      broken
        ? { status: 500, problem: problemBody(500, "boom"), headers: { "X-Request-ID": "req-1" } }
        : { json: eventsPage([failed!]) },
    );
    expect(await screen.findByText("req-1")).toBeInTheDocument();
    expect(screen.getByText("boom")).toBeInTheDocument();
    broken = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("keeps rows when Load more fails", async () => {
    const user = userEvent.setup();
    setup((call) =>
      query(call).has("cursor")
        ? { status: 500, problem: problemBody(500, "page boom") }
        : { json: eventsPage([failed!], "c2") },
    );
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByText("page boom")).toBeInTheDocument();
    expect(rows()).toHaveLength(1);
  });
});
