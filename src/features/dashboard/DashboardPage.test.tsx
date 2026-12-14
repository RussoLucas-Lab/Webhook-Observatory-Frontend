import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { components } from "@/api/schema";
import { DESTINATIONS, failure, keys, list, PROJECT, project } from "@/test/delivery";
import { stubFetch, type StubCall, type StubHandler } from "@/test/fetch";
import {
  activeDestination,
  deadLetterDelivery,
  deliveriesPage,
  deliveryItem,
  disabledDestination,
  emptyStatsOverview,
  eventDetailSample,
  sampleAttempts,
  statsOverview,
  statsTimeseries,
  timeseries,
} from "@/test/fixtures";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
import "./DashboardPage";

type Delivery = components["schemas"]["DeliveryRead"];

const OVERVIEW = "GET /api/v1/stats/overview";
const SERIES = "GET /api/v1/stats/timeseries";
const LIST = "GET /api/v1/deliveries";
const ENDPOINT = eventDetailSample.endpoint_id;
const DESTINATION = activeDestination.id;
const endpoint = { id: ENDPOINT, project_id: PROJECT, name: "shopify-orders", status: "revoked" };

beforeEach(() => seedSession());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const params = (call: StubCall) => new URLSearchParams(call.search);

interface Options {
  route?: string;
  rows?: Delivery[];
  overview?: StubHandler;
  series?: StubHandler;
  deliveries?: StubHandler;
  routes?: Record<string, StubHandler>;
}

function setup({
  route = "/dashboard",
  rows = [deadLetterDelivery],
  overview,
  series,
  deliveries,
  routes,
}: Options = {}) {
  // Mutable: polls and refetches see what the test puts here.
  const data = { rows };
  const user = userEvent.setup(
    vi.isFakeTimers() ? { advanceTimers: (ms) => vi.advanceTimersByTime(ms) } : {},
  );
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": list([project]),
    [`GET /api/v1/projects/${PROJECT}/endpoints`]: list([endpoint]),
    [DESTINATIONS]: list([activeDestination, disabledDestination]),
    [OVERVIEW]: overview ?? { json: statsOverview },
    [SERIES]: series ?? { json: statsTimeseries },
    [LIST]: deliveries ?? (() => ({ json: deliveriesPage(data.rows) })),
    ...routes,
  });
  const app = renderApp({ route });
  const callsTo = (name: string) => stub.calls.filter((c) => `${c.method} ${c.path}` === name);
  const last = (name: string) => params(callsTo(name).at(-1)!);
  const search = () => app.router.state.location.search;
  return { ...app, ...stub, data, user, callsTo, last, search };
}

const figures = () => screen.findByRole("region", { name: "Key figures" });
const radio = (name: string) => screen.getByRole("radio", { name });
const openRows = () => screen.queryAllByRole("button", { name: /^Open delivery/ });
const viewAll = () => screen.getByRole("link", { name: "View all" });
const filterButton = (name: RegExp) => screen.findByRole("button", { name });
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const fakeTimers = () => vi.useFakeTimers({ shouldAdvanceTime: true });

async function chooseFilter(app: ReturnType<typeof setup>, trigger: RegExp, option: RegExp) {
  await app.user.click(await filterButton(trigger));
  await app.user.click(await screen.findByRole("menuitemradio", { name: option }));
}

describe("controls", () => {
  it("starts at 24h by hour with no filter and a clean URL", async () => {
    const app = setup();
    await figures();
    expect(radio("24h")).toBeChecked();
    expect(radio("Hour")).toBeChecked();
    expect(app.search()).toBe("");
    expect(app.last(SERIES).get("bucket")).toBe("hour");
  });

  it("reads a deep link into the first requests", async () => {
    const app = setup({ route: `/dashboard?window=7d&bucket=day&destination_id=${DESTINATION}` });
    await figures();
    expect(radio("7d")).toBeChecked();
    expect(radio("Day")).toBeChecked();
    expect(app.last(SERIES).get("bucket")).toBe("day");
    expect(app.last(OVERVIEW).get("destination_id")).toBe(DESTINATION);
    expect(await filterButton(/destination: Billing/)).toBeInTheDocument();
  });

  it("removes invalid values without sending them", async () => {
    const app = setup({ route: "/dashboard?window=30d&bucket=minute&endpoint_id=abc" });
    await figures();
    expect(app.search()).toBe("");
    expect(app.calls.some((c) => /30d|minute|abc/.test(c.search))).toBe(false);
  });

  it("goes back to the previous window", async () => {
    const app = setup();
    await figures();
    await app.user.click(radio("7d"));
    expect(app.search()).toBe("?window=7d");
    await act(() => app.router.navigate(-1));
    expect(radio("24h")).toBeChecked();
  });

  it("switches to hour when 1h is chosen, and disables day", async () => {
    const app = setup({ route: "/dashboard?window=7d&bucket=day" });
    await figures();
    await app.user.click(radio("1h"));
    expect(radio("Hour")).toBeChecked();
    expect(radio("Day")).toBeDisabled();
    await waitFor(() => expect(app.last(SERIES).get("bucket")).toBe("hour"));
  });

  it("filters by one endpoint or destination, marked when not active", async () => {
    const app = setup({ route: `/dashboard?window=7d&endpoint_id=${ENDPOINT}` });
    await app.user.click(await filterButton(/endpoint: shopify-orders/));
    const revoked = await screen.findByRole("menuitemradio", { name: /shopify-orders/ });
    expect(revoked).toBeChecked();
    expect(revoked).toHaveTextContent("Revoked");
    expect(screen.getByRole("menuitemradio", { name: /Analytics/ })).toHaveTextContent("Disabled");

    await app.user.click(screen.getByRole("menuitemradio", { name: /Billing/ }));
    expect(app.search()).toBe(`?window=7d&destination_id=${DESTINATION}`);
    await waitFor(() => expect(app.last(OVERVIEW).get("destination_id")).toBe(DESTINATION));
    expect(app.last(OVERVIEW).has("endpoint_id")).toBe(false);

    await chooseFilter(app, /destination: Billing/, /^All endpoints/);
    expect(app.search()).toBe("?window=7d");
  });

  it("opens the filter menu and picks with the keyboard", async () => {
    const app = setup();
    await figures();
    const trigger = await filterButton(/All endpoints/);
    act(() => trigger.focus());
    await app.user.keyboard("{Enter}");
    await screen.findByRole("menuitemradio", { name: /shopify-orders/ });
    await app.user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(app.search()).toBe(`?endpoint_id=${ENDPOINT}`));
  });
});

describe("blocks", () => {
  it("shows the six figures, the legend, the note and the same numbers as a table", async () => {
    const app = setup();
    const region = await figures();
    for (const text of ["128", "96.1%", "9", "8", "51", "182 ms", "of 287 attempts · 17.8%"]) {
      expect(within(region).getByText(text)).toBeInTheDocument();
    }
    expect(within(region).getByText("3 pending, 1 processing, 4 retry scheduled")).toBeTruthy();

    const legend = await screen.findByRole("list", { name: "Legend" });
    expect(
      within(legend)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["Succeeded", "Other", "Retry scheduled", "Dead letter", "Events received"]);
    expect(screen.getByRole("heading", { name: "Deliveries per hour · UTC" })).toBeTruthy();
    expect(screen.getByText(/counted by their current status/)).toBeInTheDocument();

    const requests = app.calls.length;
    await app.user.click(radio("Table"));
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(4);
    // events, pending, processing, retry, succeeded, dead, cancelled, total
    expect(
      within(rows[3]!)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["6", "1", "1", "2", "6", "2", "0", "12"]);
    expect(app.search()).toBe("");
    expect(app.calls).toHaveLength(requests);
  });

  it.each([
    ["Could not load the KPIs", { overview: failure(500, "boom", "req-1") }],
    ["Could not load the chart", { series: failure(422, "Too many buckets.", "req-1") }],
    ["Could not load dead letters", { deliveries: failure(500, "boom", "req-1") }],
  ])("fails on its own: %s", async (title, options) => {
    setup(options);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(title);
    expect(alert).toHaveTextContent("req-1");
    expect(within(alert).getByRole("button", { name: "Retry" })).toBeInTheDocument();
    // The other two blocks are shown.
    const others = () =>
      [
        screen.queryByRole("region", { name: "Key figures" }),
        screen.queryByRole("list", { name: "Legend" }),
        openRows()[0],
      ].filter(Boolean);
    await waitFor(() => expect(others()).toHaveLength(2));
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("keeps the data when a poll fails", async () => {
    fakeTimers();
    let broken = false;
    const app = setup({
      overview: () => (broken ? failure(500, "boom") : { json: statsOverview }),
      series: () => (broken ? failure(500, "boom") : { json: statsTimeseries }),
      deliveries: () =>
        broken ? failure(500, "boom") : { json: deliveriesPage([deadLetterDelivery]) },
    });
    await figures();
    await waitFor(() => expect(openRows()).toHaveLength(1));
    broken = true;
    await advance(16_000);
    expect(app.callsTo(OVERVIEW).length).toBeGreaterThan(1);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Key figures" })).toHaveTextContent("128");
    expect(openRows()).toHaveLength(1);
  });

  it("says when a window is empty", async () => {
    setup({
      rows: [],
      overview: { json: emptyStatsOverview },
      series: {
        json: timeseries({
          from: "2026-12-10T12:00:00Z",
          to: "2026-12-10T15:00:00Z",
          bucket: "hour",
        }),
      },
    });
    const region = await figures();
    expect(within(region).getAllByText("—")).toHaveLength(2);
    expect(within(region).getByText("no attempts")).toBeInTheDocument();
    expect(await screen.findByText("No activity in this window")).toBeInTheDocument();
    expect(await screen.findByText("No dead letters")).toBeInTheDocument();
  });

  it("keeps the old numbers, busy, while a new window loads, then shows its error", async () => {
    fakeTimers();
    let calls = 0;
    const app = setup({
      overview: () =>
        ++calls === 1 ? { json: statsOverview } : { ...failure(500, "boom"), delayMs: 1000 },
    });
    const region = await figures();
    await app.user.click(radio("7d"));
    expect(region).toHaveAttribute("aria-busy", "true");
    expect(region).toHaveTextContent("128");

    // Two retries of a second each.
    await advance(10_000);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the KPIs");
    expect(screen.queryByRole("region", { name: "Key figures" })).not.toBeInTheDocument();
    // A later poll keeps the error instead of bringing the old numbers back.
    await advance(15_500);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Key figures" })).not.toBeInTheDocument();
  });
});

describe("needs attention", () => {
  it("counts the window's dead letters and follows a destination filter", async () => {
    const app = setup({ route: `/dashboard?destination_id=${DESTINATION}` });
    expect(await screen.findByText("9 dead letters in the last 24 hours")).toBeInTheDocument();
    expect(screen.getByText("9 · 24h")).toBeInTheDocument();
    expect(app.last(LIST).get("destination_id")).toBe(DESTINATION);
    expect(app.last(LIST).get("limit")).toBe("5");
    expect(viewAll()).toHaveAttribute(
      "href",
      `/deliveries?status=dead_letter&destination_id=${DESTINATION}`,
    );
  });

  it("hides the count at zero", async () => {
    setup({ overview: { json: emptyStatsOverview } });
    await waitFor(() => expect(openRows()).toHaveLength(1));
    await figures();
    expect(screen.queryByText(/ · 24h$/)).not.toBeInTheDocument();
  });

  it("lists nothing for an endpoint and links to its failed events", async () => {
    const app = setup({ route: `/dashboard?endpoint_id=${ENDPOINT}` });
    await figures();
    expect(screen.getByRole("link", { name: /failed events/ })).toHaveAttribute(
      "href",
      `/events?endpoint_id=${ENDPOINT}&delivery_status=failed`,
    );
    expect(openRows()).toHaveLength(0);
    expect(app.callsTo(LIST)).toHaveLength(0);
  });

  const sheetRoutes = {
    [keys(deadLetterDelivery.id).detail]: { json: deadLetterDelivery },
    [keys(deadLetterDelivery.id).attempts]: { json: { items: sampleAttempts } },
  };
  const sheet = () => screen.queryByRole("dialog", { name: "Delivery d1000001" });

  it("opens the sheet from the keyboard and returns to the row", async () => {
    const app = setup({ route: "/dashboard?window=7d", routes: sheetRoutes });
    await waitFor(() => expect(openRows()).toHaveLength(1));
    const row = openRows()[0]!;
    act(() => row.focus());
    await app.user.keyboard("{Enter}");
    await screen.findByRole("dialog", { name: "Delivery d1000001" });
    expect(app.search()).toBe(`?window=7d&delivery=${deadLetterDelivery.id}`);
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(app.search()).toBe("?window=7d");
    expect(row).toHaveFocus();
  });

  it('focuses "View all" when the row is gone', async () => {
    fakeTimers();
    const app = setup({ routes: sheetRoutes });
    await waitFor(() => expect(openRows()).toHaveLength(1));
    await app.user.click(openRows()[0]!);
    await screen.findByRole("dialog", { name: "Delivery d1000001" });
    app.data.rows = [deliveryItem(1, "2026-12-10T15:00:00Z")];
    await advance(4500);
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(() => expect(viewAll()).toHaveFocus());
  });

  it("links the event without opening the sheet", async () => {
    const app = setup();
    await waitFor(() => expect(openRows()).toHaveLength(1));
    const link = screen.getByRole("link", { name: "Event a80f3c21" });
    expect(link).toHaveAttribute("href", `/events/${deadLetterDelivery.event_id}`);
    expect(app.search()).toBe("");
  });
});

describe("unknown filter id", () => {
  it("says the destination doesn't exist and clears the filter", async () => {
    const id = "00000000-0000-4000-8000-000000000000";
    const app = setup({
      route: `/dashboard?window=7d&destination_id=${id}`,
      routes: { [`GET /api/v1/destinations/${id}`]: failure(404, "Destination not found.") },
    });
    expect(await screen.findByText("Destination not found")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Key figures" })).not.toBeInTheDocument();
    await app.user.click(screen.getByRole("button", { name: "Clear filter" }));
    expect(app.search()).toBe("?window=7d");
    expect(await figures()).toBeInTheDocument();
  });
});
