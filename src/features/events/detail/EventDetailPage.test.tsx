import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { components } from "@/api/schema";
import {
  activeDestination,
  binaryEventDetail,
  cancelledDelivery,
  deadLetterDelivery,
  disabledDestination,
  emptyEventDetail,
  eventDetail,
  eventDetailSample,
  pausedDelivery,
  retryScheduledDelivery,
  SAMPLE_BODY,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { problemBody, stubFetch, type StubHandler } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
// Preloads the lazy route chunk so the first test does not time out on the import.
import "./EventDetailPage";

type Schemas = components["schemas"];

const ID = eventDetailSample.id;
const PROJECT = activeDestination.project_id;
const ENDPOINT = eventDetailSample.endpoint_id;
const DETAIL = `GET /api/v1/events/${ID}`;
const REPLAY = `POST /api/v1/events/${ID}/replay`;
const PROJECT_DESTINATIONS = `GET /api/v1/projects/${PROJECT}/destinations`;

const slack: Schemas["DestinationRead"] = {
  ...activeDestination,
  id: "5b0c1d2e-3f40-4a51-8b62-73c84d95e0a1",
  name: "Slack",
};

const project = {
  id: PROJECT,
  name: "Payments",
  description: null,
  created_at: "2026-12-09T10:00:00Z",
  updated_at: "2026-12-09T10:00:00Z",
};
const endpoint = { id: ENDPOINT, name: "orders", project_id: PROJECT, status: "active" };
const list = (items: unknown[]) => ({ json: { items, next_cursor: null } });
const open = (overrides: Partial<Schemas["DeliveryRead"]> = {}) => ({
  ...successfulReplayDelivery,
  status: "pending" as const,
  completed_at: null,
  ...overrides,
});

interface Setup {
  detail?: StubHandler;
  destinations?: StubHandler;
  linked?: StubHandler;
  names?: boolean;
  routes?: Record<string, StubHandler>;
  route?: string;
}

function setup({
  detail = { json: eventDetailSample },
  destinations = list([activeDestination, disabledDestination, slack]),
  linked = list([activeDestination]),
  names = true,
  routes = {},
  route = `/events/${ID}`,
}: Setup = {}) {
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/events": list([]),
    "GET /api/v1/projects": list(names ? [project] : []),
    [`GET /api/v1/projects/${PROJECT}/endpoints`]: list([endpoint]),
    [PROJECT_DESTINATIONS]: destinations,
    [`GET /api/v1/endpoints/${ENDPOINT}/destinations`]: linked,
    [DETAIL]: detail,
    [`GET /api/v1/deliveries/${deadLetterDelivery.id}`]: { json: deadLetterDelivery },
    [`GET /api/v1/deliveries/${deadLetterDelivery.id}/attempts`]: { json: { items: [] } },
    ...routes,
  });
  const app = renderApp({ route });
  const count = (key: string) => stub.calls.filter((c) => `${c.method} ${c.path}` === key).length;
  return { ...app, ...stub, count };
}

const meta = (label: string) => screen.getByText(label, { selector: "dt" }).parentElement!;
const panel = () => screen.getByRole("region", { name: /^Deliveries/ });
const deliveryRows = () => within(panel()).getAllByRole("listitem");

beforeEach(() => seedSession());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("header and meta", () => {
  it("renders the §12 detail", async () => {
    setup();
    expect(await screen.findByRole("heading", { name: `Event ${ID}` })).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(screen.getByText("replayed OK")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replay" })).toBeEnabled();

    const endpointCell = meta("Endpoint");
    expect(await within(endpointCell).findByRole("link", { name: "orders" })).toHaveAttribute(
      "href",
      `/endpoints/${ENDPOINT}`,
    );
    expect(within(endpointCell).getByRole("link", { name: "Payments" })).toHaveAttribute(
      "href",
      `/projects/${PROJECT}`,
    );
    expect(meta("Method")).toHaveTextContent("POST");
    expect(meta("Content type")).toHaveTextContent("application/json");
    expect(meta("Size")).toHaveTextContent("444 B");
    expect(meta("Source IP")).toHaveTextContent("203.0.113.24");
    expect(meta("External id")).toHaveTextContent("evt_1QF8aK2");

    const rows = deliveryRows();
    expect(rows).toHaveLength(2);
    const replay = within(rows[1]!);
    expect(replay.getByText("replay")).toBeInTheDocument();
    expect(replay.getByText("Succeeded")).toBeInTheDocument();
    expect(replay.getByText("1 / 5")).toBeInTheDocument();
    expect(replay.getByText(/ago$/)).toBeInTheDocument();
    expect(within(rows[0]!).getByText("Dead letter")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("http_500")).toBeInTheDocument();
  });

  it("copies the full event id", async () => {
    const user = userEvent.setup();
    setup();
    await screen.findByRole("heading", { name: `Event ${ID}` });
    await user.click(screen.getByRole("button", { name: "Copy id a80f3c21" }));
    expect(await navigator.clipboard.readText()).toBe(ID);
  });

  it("falls back to short ids for unresolved endpoint and project", async () => {
    setup({ names: false });
    await screen.findByRole("heading", { name: `Event ${ID}` });
    const cell = meta("Endpoint");
    expect(within(cell).getByRole("link", { name: ENDPOINT.slice(0, 8) })).toBeInTheDocument();
    expect(within(cell).getByRole("link", { name: PROJECT.slice(0, 8) })).toBeInTheDocument();
  });

  it("shows — for missing content type, source IP and external id", async () => {
    setup({
      detail: {
        json: eventDetail({ content_type: null, source_ip: null, external_event_id: null }),
      },
    });
    await screen.findByRole("heading", { name: `Event ${ID}` });
    expect(meta("Content type")).toHaveTextContent("—");
    expect(meta("Source IP")).toHaveTextContent("—");
    expect(meta("External id")).toHaveTextContent("—");
  });
});

describe("body", () => {
  it("renders the JSON tree and collapses an object", async () => {
    const user = userEvent.setup();
    setup();
    const region = await screen.findByRole("region", { name: "JSON body" });
    expect(within(region).getByText("48250.75")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Collapse data.order.customer" }));
    expect(within(region).getByText("{ 4 keys }")).toBeInTheDocument();
  });

  it("shows the original string in Raw mode and keeps it across tabs", async () => {
    const user = userEvent.setup();
    setup();
    await screen.findByRole("region", { name: "JSON body" });
    const raw = screen.getByRole("button", { name: "Raw" });
    expect(raw).toHaveAttribute("aria-pressed", "false");
    await user.click(raw);
    expect(raw).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("region", { name: "Raw body" })).toHaveTextContent(SAMPLE_BODY);

    await user.click(screen.getByRole("tab", { name: "Headers" }));
    await user.click(screen.getByRole("tab", { name: "Body" }));
    expect(screen.getByRole("button", { name: "Raw" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows a text body without the Raw toggle", async () => {
    setup({
      detail: { json: eventDetail({ content_type: "text/plain", body: "hello\nworld" }) },
    });
    const region = await screen.findByRole("region", { name: "Body" });
    expect(region).toHaveTextContent("helloworld");
    expect(screen.queryByRole("button", { name: "Raw" })).not.toBeInTheDocument();
  });

  it("falls back to text with a notice for broken JSON", async () => {
    setup({ detail: { json: eventDetail({ body: '{"a":', body_size: 5 }) } });
    expect(await screen.findByText("Not valid JSON, shown as text.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Body" })).toHaveTextContent('{"a":');
  });

  it("shows a binary placeholder with Download and no Copy", async () => {
    setup({ detail: { json: binaryEventDetail } });
    expect(await screen.findByText("Binary content (4 B)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Copy body" })).not.toBeInTheDocument();
  });

  it("disables Copy and Download for an empty body", async () => {
    setup({ detail: { json: emptyEventDetail } });
    expect(await screen.findByText("Empty body (0 bytes)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy body" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Download" })).toBeDisabled();
  });

  it("renders a big array progressively", async () => {
    const user = userEvent.setup();
    const body = JSON.stringify(Array.from({ length: 300 }, (_, i) => i));
    setup({ detail: { json: eventDetail({ body, body_size: body.length }) } });
    await screen.findByRole("region", { name: "JSON body" });
    expect(screen.queryByText("299")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show 100 more" }));
    expect(screen.getByText("299")).toBeInTheDocument();
  });

  it("copies the whole body, whatever is rendered", async () => {
    const user = userEvent.setup();
    const body = JSON.stringify(Array.from({ length: 1500 }, (_, i) => i));
    setup({ detail: { json: eventDetail({ body, body_size: body.length }) } });
    await screen.findByRole("region", { name: "JSON body" });
    expect(screen.queryByText("1499")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Copy body" }));
    expect(await navigator.clipboard.readText()).toBe(body);
  });

  it("parses a large body in a deferred render and collapses deep levels", async () => {
    const big = JSON.stringify({ a: { b: { c: 1 } }, pad: "x".repeat(110 * 1024) });
    setup({ detail: { json: eventDetail({ body: big, body_size: big.length }) } });
    const region = await screen.findByRole("region", { name: "JSON body" });
    expect(within(region).getByRole("button", { name: "Expand a.b" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("copies the exact body", async () => {
    const user = userEvent.setup();
    setup();
    await screen.findByRole("region", { name: "JSON body" });
    await user.click(screen.getByRole("button", { name: "Copy body" }));
    expect(await navigator.clipboard.readText()).toBe(SAMPLE_BODY);
  });

  describe("download", () => {
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    afterEach(() => {
      URL.createObjectURL = original.create;
      URL.revokeObjectURL = original.revoke;
    });

    it("saves the blob under <id>.json and revokes the URL", async () => {
      const user = userEvent.setup();
      const revoked: string[] = [];
      URL.createObjectURL = () => "blob:body";
      URL.revokeObjectURL = (url) => void revoked.push(url);
      const downloads: string[] = [];
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        downloads.push(this.download);
      });
      const { count } = setup({
        routes: { [`GET /api/v1/events/${ID}/body`]: { text: SAMPLE_BODY } },
      });

      await screen.findByRole("region", { name: "JSON body" });
      await user.click(screen.getByRole("button", { name: "Download" }));
      await waitFor(() => expect(revoked).toEqual(["blob:body"]));
      expect(downloads).toEqual([`${ID}.json`]);
      expect(count(`GET /api/v1/events/${ID}/body`)).toBe(1);
    });

    it("shows an error toast and re-enables the button when it fails", async () => {
      const user = userEvent.setup();
      const error = vi.spyOn(toast, "error").mockReturnValue("t");
      setup({
        routes: {
          [`GET /api/v1/events/${ID}/body`]: {
            status: 500,
            problem: problemBody(500, "Storage unavailable."),
            headers: { "X-Request-ID": "req-5" },
          },
        },
      });
      await screen.findByRole("region", { name: "JSON body" });
      await user.click(screen.getByRole("button", { name: "Download" }));
      await waitFor(() => expect(error).toHaveBeenCalled());
      expect(error.mock.calls[0]![0]).toBe("Storage unavailable.");
      expect(screen.getByRole("button", { name: "Download" })).toBeEnabled();
    });
  });
});

describe("tabs", () => {
  it("opens the Headers tab from the URL and hides the body toolbar", async () => {
    setup({ route: `/events/${ID}?tab=headers` });
    expect(await screen.findByRole("tab", { name: "Headers" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Raw" })).not.toBeInTheDocument();
    const redacted = screen.getAllByText("[REDACTED]");
    expect(redacted).toHaveLength(2);
    expect(redacted[0]).toHaveClass("italic");
    expect(screen.getByText("x-forwarded-for")).toBeInTheDocument();
  });

  it("replaces the history entry when switching tabs", async () => {
    const user = userEvent.setup();
    const { router } = setup();
    await screen.findByRole("region", { name: "JSON body" });
    await user.click(screen.getByRole("tab", { name: "Query" }));
    expect(router.state.location.search).toBe("?tab=query");
    expect(router.state.historyAction).toBe("REPLACE");
    expect(screen.getAllByText("tag")).toHaveLength(2);
    expect(screen.getByText("a")).toBeInTheDocument();
    expect(screen.getByText("b")).toBeInTheDocument();
    expect(screen.getByText("[REDACTED]")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download" })).not.toBeInTheDocument();
  });

  it("falls back to Body for an unknown tab", async () => {
    setup({ route: `/events/${ID}?tab=nope` });
    expect(await screen.findByRole("tab", { name: "Body" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("shows the empty labels", async () => {
    const user = userEvent.setup();
    setup({ detail: { json: eventDetail({ headers: {}, query_params: {} }) } });
    await user.click(await screen.findByRole("tab", { name: "Headers" }));
    expect(screen.getByText("No headers")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Query" }));
    expect(screen.getByText("No query parameters")).toBeInTheDocument();
  });
});

describe("deliveries panel", () => {
  const rowFor = (name: RegExp) => screen.getByRole("button", { name }).closest("li")!;

  it("shows a paused delivery without a countdown", async () => {
    setup({ detail: { json: eventDetail({ deliveries: [pausedDelivery] }) } });
    const row = within(await waitFor(() => rowFor(/^Open delivery to Analytics/)));
    expect(row.getByText("Paused — destination disabled")).toBeInTheDocument();
    expect(row.getByText("paused")).toBeInTheDocument();
    expect(row.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("shows the retry countdown and the error chip", async () => {
    const delivery = {
      ...retryScheduledDelivery,
      next_attempt_at: new Date(Date.now() + 18_000).toISOString(),
    };
    setup({ detail: { json: eventDetail({ deliveries: [delivery] }) } });
    const row = within(await waitFor(() => rowFor(/^Open delivery to Billing/)));
    expect(row.getByText("Retry scheduled")).toBeInTheDocument();
    expect(row.getByText("timeout")).toBeInTheDocument();
    expect(row.getByRole("timer")).toHaveTextContent(/^retry in (1[6-9]|20)s$/);
    expect(row.getByText("2 / 5")).toBeInTheDocument();
  });

  it("renders an unknown error code and a cancelled delivery", async () => {
    const odd = { ...deadLetterDelivery, last_error_code: "brand_new_failure" };
    setup({ detail: { json: eventDetail({ deliveries: [odd, cancelledDelivery] }) } });
    expect(await screen.findByText("brand_new_failure")).toBeInTheDocument();
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
  });

  it("shows an empty state without deliveries", async () => {
    setup({ detail: { json: eventDetail({ deliveries: [] }) } });
    expect(await screen.findByText("No deliveries")).toBeInTheDocument();
    expect(within(panel()).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("opens a delivery with Enter", async () => {
    const user = userEvent.setup();
    const { router } = setup();
    const button = await screen.findByRole("button", { name: /^Open delivery to .*Dead letter$/ });
    button.focus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(router.state.location.search).toBe(`?delivery=${deadLetterDelivery.id}`),
    );
    expect(router.state.location.pathname).toBe(`/events/${ID}`);
    expect(screen.getByRole("dialog", { name: "Delivery d1000001" })).toBeInTheDocument();
  });
});

describe("polling and states", () => {
  it("polls a failed event with an open replay, then stops once all are terminal", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const { count } = setup({
      detail: () => ({
        json:
          ++call < 3
            ? eventDetail({ deliveries: [deadLetterDelivery, open()] })
            : eventDetailSample,
      }),
    });
    await screen.findByRole("heading", { name: `Event ${ID}` });
    expect(screen.getByText("Failed")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(2100));
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(count(DETAIL)).toBe(3);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(count(DETAIL)).toBe(3);
  });

  it("stops polling when Live is turned off", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    const { count } = setup({
      detail: { json: eventDetail({ deliveries: [open()] }) },
    });
    await screen.findByRole("heading", { name: `Event ${ID}` });
    await user.click(screen.getByRole("button", { name: /^Live/ }));
    const before = count(DETAIL);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(count(DETAIL)).toBe(before);
  });

  it("shows the retention state for a 404 on the first load", async () => {
    setup({ detail: { status: 404, problem: problemBody(404, "Event not found.") } });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Event not found" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/removed by retention/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Events" })).toHaveAttribute("href", "/events");
  });

  it("switches to the retention state when a poll returns 404", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const { count } = setup({
      detail: () =>
        ++call === 1
          ? { json: eventDetail({ deliveries: [open()] }) }
          : { status: 404, problem: problemBody(404, "Event not found.") },
    });
    await screen.findByRole("heading", { name: `Event ${ID}` });
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(await screen.findByText(/removed by retention/)).toBeInTheDocument();
    const after = count(DETAIL);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(count(DETAIL)).toBe(after);
  });

  it("shows a server error with the request id, and Retry loads the event", async () => {
    const user = userEvent.setup();
    let call = 0;
    setup({
      // The first load is retried twice on 5xx before it gives up.
      detail: () =>
        ++call <= 3
          ? {
              status: 500,
              problem: problemBody(500, "Database is down."),
              headers: { "X-Request-ID": "req-9" },
            }
          : { json: eventDetailSample },
    });
    expect(await screen.findByText("Database is down.")).toBeInTheDocument();
    expect(screen.getByText("req-9")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: `Event ${ID}` })).toBeInTheDocument();
  });

  it("keeps the data on screen when a poll fails", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const { count } = setup({
      detail: () =>
        ++call === 1
          ? { json: eventDetail({ deliveries: [open()] }) }
          : { status: 500, problem: problemBody(500, "boom") },
    });
    await screen.findByRole("heading", { name: `Event ${ID}` });
    await act(() => vi.advanceTimersByTimeAsync(2100));
    await waitFor(() => expect(count(DETAIL)).toBeGreaterThan(1));
    expect(screen.getByRole("heading", { name: `Event ${ID}` })).toBeInTheDocument();
    expect(screen.queryByText("Could not load event")).not.toBeInTheDocument();
  });

  it("sends no request for an invalid id", async () => {
    const { calls } = setup({ route: "/events/not-a-uuid" });
    expect(await screen.findByText("That is not a valid event id.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Events" })).toHaveAttribute("href", "/events");
    expect(calls.filter((c) => c.path.startsWith("/api/v1/events/"))).toHaveLength(0);
  });
});

describe("replay dialog", () => {
  async function openDialog(user: ReturnType<typeof userEvent.setup>) {
    await screen.findByRole("heading", { name: `Event ${ID}` });
    await user.click(screen.getByRole("button", { name: "Replay" }));
    return screen.findByRole("dialog", { name: "Replay event a80f3c21" });
  }

  it("lists linked destinations first, dims disabled ones and preselects the failed one", async () => {
    const user = userEvent.setup();
    setup();
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    expect(dialog.getAllByRole("radio").map((r) => r.id)).toEqual([
      `replay-destination-${activeDestination.id}`,
      `replay-destination-${disabledDestination.id}`,
      `replay-destination-${slack.id}`,
    ]);
    expect(dialog.getByRole("radio", { name: /Billing/ })).toBeChecked();
    expect(dialog.getByRole("radio", { name: /Billing/ })).toHaveAccessibleName(/linked/);
    expect(dialog.getByRole("radio", { name: /Analytics/ })).toBeDisabled();
    expect(dialog.getByRole("radio", { name: /Analytics/ })).toHaveAccessibleName(/disabled/);
    expect(dialog.getByText(/Creates a new delivery/)).toBeInTheDocument();
  });

  it("returns focus to the Replay button when it closes", async () => {
    const user = userEvent.setup();
    setup();
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: "Replay" })).toHaveFocus());
  });

  it("requests the project destinations again when it opens", async () => {
    const user = userEvent.setup();
    const { count } = setup();
    await screen.findByRole("heading", { name: `Event ${ID}` });
    await waitFor(() => expect(count(PROJECT_DESTINATIONS)).toBe(1));
    await openDialog(user);
    await waitFor(() => expect(count(PROJECT_DESTINATIONS)).toBe(2));
  });

  it("still lists destinations when the linked lookup fails", async () => {
    const user = userEvent.setup();
    setup({ linked: { status: 500, problem: problemBody(500, "boom") } });
    const dialog = within(await openDialog(user));
    const slackRadio = await dialog.findByRole("radio", { name: /Slack/ });
    expect(slackRadio).toBeEnabled();
    expect(dialog.queryByText("linked")).not.toBeInTheDocument();
  });

  it("disables Replay when every destination is disabled", async () => {
    const user = userEvent.setup();
    setup({
      destinations: list([{ ...activeDestination, status: "disabled" }, disabledDestination]),
    });
    const dialog = within(await openDialog(user));
    expect(await dialog.findByText(/Every destination is disabled/)).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Replay" })).toBeDisabled();
  });

  it("shows an empty state for a project without destinations", async () => {
    const user = userEvent.setup();
    setup({ destinations: list([]), linked: list([]) });
    const dialog = within(await openDialog(user));
    expect(await dialog.findByText("This project has no destinations")).toBeInTheDocument();
    expect(dialog.getByRole("link", { name: "Open project" })).toHaveAttribute(
      "href",
      `/projects/${PROJECT}`,
    );
    expect(dialog.getByRole("button", { name: "Replay" })).toBeDisabled();
  });

  it("sends one request for a double click", async () => {
    const user = userEvent.setup();
    const { count } = setup({
      routes: {
        [REPLAY]: {
          status: 201,
          json: open({ id: "d1000007-0000-4000-8000-000000000007" }),
          delayMs: 50,
        },
      },
    });
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    await user.dblClick(dialog.getByRole("button", { name: "Replay" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(count(REPLAY)).toBe(1);
  });

  it("locks the dialog while the request is in flight", async () => {
    const user = userEvent.setup();
    setup({ routes: { [REPLAY]: { status: 201, json: open(), delayMs: 300 } } });
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    await user.click(dialog.getByRole("button", { name: "Replay" }));

    expect(await dialog.findByRole("button", { name: "Replaying…" })).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("closes, toasts and shows the new pending row on 201", async () => {
    const user = userEvent.setup();
    const success = vi.spyOn(toast, "success").mockReturnValue("t");
    const created = open({ id: "d1000007-0000-4000-8000-000000000007" });
    let replayed = false;
    const { count } = setup({
      detail: () => ({
        json: replayed
          ? eventDetail({ deliveries: [deadLetterDelivery, successfulReplayDelivery, created] })
          : eventDetailSample,
      }),
      routes: {
        [REPLAY]: () => {
          replayed = true;
          return { status: 201, json: created };
        },
      },
    });
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    await user.click(dialog.getByRole("button", { name: "Replay" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(success).toHaveBeenCalledWith("Replay queued to Billing · d1000007");
    await waitFor(() => expect(deliveryRows()).toHaveLength(3));
    expect(within(deliveryRows()[2]!).getByText("Pending")).toBeInTheDocument();
    expect(count(DETAIL)).toBeGreaterThanOrEqual(2);
  });

  it("shows a 409 inline, reloads the destinations and clears the selection", async () => {
    const user = userEvent.setup();
    let loads = 0;
    const { count } = setup({
      destinations: () =>
        ++loads <= 2
          ? list([activeDestination, disabledDestination, slack])
          : list([{ ...activeDestination, status: "disabled" }, disabledDestination, slack]),
      routes: {
        [REPLAY]: {
          status: 409,
          problem: problemBody(409, "Destination is disabled and cannot receive new deliveries."),
          headers: { "X-Request-ID": "req-7" },
        },
      },
    });
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    await user.click(dialog.getByRole("button", { name: "Replay" }));

    expect(
      await dialog.findByText(/Destination is disabled and cannot receive new deliveries/),
    ).toBeInTheDocument();
    expect(dialog.getByText("req-7")).toBeInTheDocument();
    await waitFor(() => expect(count(PROJECT_DESTINATIONS)).toBeGreaterThanOrEqual(3));
    await waitFor(() => expect(dialog.getByRole("radio", { name: /Billing/ })).toBeDisabled());
    expect(dialog.getByRole("radio", { name: /Billing/ })).not.toBeChecked();
    expect(dialog.getByRole("button", { name: "Replay" })).toBeDisabled();
  });

  it("shows the field message of a 422 with the request id", async () => {
    const user = userEvent.setup();
    setup({
      routes: {
        [REPLAY]: {
          status: 422,
          problem: problemBody(422, "Validation failed.", {
            errors: [
              {
                loc: ["body", "destination_id"],
                msg: "Destination not found in the event's project.",
                type: "value_error",
              },
            ],
          }),
          headers: { "X-Request-ID": "req-8" },
        },
      },
    });
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    await user.click(dialog.getByRole("button", { name: "Replay" }));
    expect(
      await dialog.findByText("Destination not found in the event's project."),
    ).toBeInTheDocument();
    expect(dialog.getByText("req-8")).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Replay" })).toBeEnabled();
  });

  it("switches to the retention state on a 404", async () => {
    const user = userEvent.setup();
    vi.spyOn(toast, "error").mockReturnValue("t");
    let gone = false;
    setup({
      detail: () =>
        gone
          ? { status: 404, problem: problemBody(404, "Event not found.") }
          : { json: eventDetailSample },
      routes: {
        [REPLAY]: () => {
          gone = true;
          return { status: 404, problem: problemBody(404, "Event not found.") };
        },
      },
    });
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    await user.click(dialog.getByRole("button", { name: "Replay" }));
    expect(await screen.findByText(/removed by retention/)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("warns that the outcome is unknown after a network error and refetches the event", async () => {
    const user = userEvent.setup();
    const { count } = setup({ routes: { [REPLAY]: { networkError: true } } });
    const dialog = within(await openDialog(user));
    await dialog.findByRole("radio", { name: /Billing/ });
    const before = count(DETAIL);
    await user.click(dialog.getByRole("button", { name: "Replay" }));
    expect(await dialog.findByText(/may or may not have been created/)).toBeInTheDocument();
    await waitFor(() => expect(count(DETAIL)).toBeGreaterThan(before));
    expect(dialog.getByRole("button", { name: "Replay" })).toBeEnabled();
  });
});
