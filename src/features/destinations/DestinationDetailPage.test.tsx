import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import {
  activeDestination,
  activeEndpoint,
  cancelledDelivery,
  deliveriesPage,
  destinationsPage,
  disabledDestination,
  endpointsPage,
  eventDetailSample,
  eventsPage,
  paymentsProject,
  projectsPage,
  retryScheduledDelivery,
  sampleAttempts,
  statsOverview,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { heldResponse, problemBody, stubFetch, type StubHandler } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
// Preloads the lazy route chunks so the first tests do not time out on the import.
import "@/features/deliveries/DeliveriesPage";
import "@/features/projects/ProjectDetailPage";
import "./DestinationDetailPage";

type Schemas = components["schemas"];
type Destination = Schemas["DestinationRead"];
type Delivery = Schemas["DeliveryRead"];

const PROJECT = `/api/v1/projects/${paymentsProject.id}`;
const DELIVERIES = "/api/v1/deliveries";

interface Options {
  destination?: Destination;
  deliveries?: Delivery[];
  route?: string;
  get?: StubHandler;
  patch?: StubHandler;
  list?: StubHandler;
  project?: StubHandler;
}

/** An API that remembers what was written to one destination and its deliveries. */
function setup({
  destination = activeDestination,
  deliveries = [retryScheduledDelivery, successfulReplayDelivery],
  route,
  get,
  patch,
  list,
  project = { json: paymentsProject },
}: Options = {}) {
  let stored = destination;
  const rows = deliveries.map((row) => ({ ...row, destination_id: destination.id }));
  const path = `/api/v1/destinations/${destination.id}`;
  const deliveryRoutes = Object.fromEntries(
    rows.flatMap((row, index) => [
      [`GET ${DELIVERIES}/${row.id}`, () => ({ json: rows[index] })],
      [`GET ${DELIVERIES}/${row.id}/attempts`, { json: { items: sampleAttempts } }],
      [
        `POST ${DELIVERIES}/${row.id}/cancel`,
        () => {
          rows[index] = { ...rows[index]!, status: cancelledDelivery.status };
          return { json: rows[index] };
        },
      ],
    ]),
  );
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": { json: projectsPage([paymentsProject]) },
    [`GET ${PROJECT}`]: project,
    [`GET ${PROJECT}/endpoints`]: { json: endpointsPage([activeEndpoint]) },
    [`GET ${PROJECT}/destinations`]: () => ({ json: destinationsPage([stored]) }),
    [`GET ${path}`]: get ?? (() => ({ json: stored })),
    [`PATCH ${path}`]:
      patch ??
      ((call) => {
        const { auth_header, ...rest } = JSON.parse(call.body!) as Schemas["DestinationUpdate"];
        stored = { ...stored, ...(rest as Partial<Destination>) };
        if (auth_header !== undefined) {
          stored.has_auth_header = auth_header !== null;
          stored.auth_header_name = auth_header?.name ?? null;
        }
        return { json: stored };
      }),
    [`GET ${DELIVERIES}`]:
      list ??
      ((call) => {
        const status = new URLSearchParams(call.search).get("status");
        return { json: deliveriesPage(rows.filter((row) => !status || row.status === status)) };
      }),
    "GET /api/v1/stats/overview": { json: statsOverview },
    "GET /api/v1/events": { json: eventsPage([]) },
    [`GET /api/v1/events/${eventDetailSample.id}`]: { json: eventDetailSample },
    ...deliveryRoutes,
  });
  const app = renderApp({ route: route ?? `/destinations/${destination.id}` });
  const callsTo = (target: string, method = "GET") =>
    stub.calls.filter((call) => call.method === method && call.path === target);
  return {
    ...app,
    user: userEvent.setup(),
    calls: stub.calls,
    callsTo,
    path,
    rows,
    reads: () => callsTo(path),
    patches: () => callsTo(path, "PATCH"),
    listCalls: () => callsTo(DELIVERIES),
    /** Changes it behind the screen's back. */
    changeElsewhere: (change: Partial<Destination>) => {
      stored = { ...stored, ...change };
    },
  };
}

const heading = (name = "Billing") => screen.findByRole("heading", { level: 1, name });
const form = () => within(screen.getByRole("form", { name: "Destination settings" }));
const field = (label: string) => form().getByLabelText(label);
const nameField = () => field("Name");
const urlField = () => field("URL");
const timeoutField = () => field("Timeout (ms)");
const headerName = () => field("Auth header name");
const headerValue = () => field("Auth header value (write-only)");
const save = () => form().getByRole("button", { name: /^(Save changes|Saving…|Checking DNS…)$/ });
const note = () => form().getByRole("status");
const enabled = () => screen.getByRole("switch", { name: "Enabled" });
const confirmation = () => within(screen.getByRole("alertdialog"));
const noDialog = () => {
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
};
const block = () => within(screen.getByRole("region", { name: /^Deliveries to / }));
const tab = (name: string | RegExp) => block().getByRole("tab", { name });
const rowButton = (status: string | RegExp = /Retry scheduled/) =>
  block().findByRole("button", { name: status });
const breadcrumb = () => within(screen.getByRole("navigation", { name: "breadcrumb" }));
const serverError = (status: number, detail: string) => ({
  status,
  problem: problemBody(status, detail),
  headers: { "X-Request-ID": "req-5" },
});

// The toaster isn't part of the routes: what is asked of it is checked instead.
let toasts = vi.spyOn(toast, "error");

beforeEach(() => {
  seedSession();
  toasts = vi.spyOn(toast, "error").mockReturnValue("t");
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("loading", () => {
  it("shows not found on a 404, without asking for deliveries", async () => {
    const { listCalls } = setup({ get: serverError(404, "Destination not found.") });
    expect(await screen.findByText("Destination not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(screen.queryByText(/retention/)).not.toBeInTheDocument();
    expect(listCalls()).toHaveLength(0);
  });

  it("sends no request for a malformed id", async () => {
    const { calls } = setup({ route: "/destinations/abc" });
    expect(await screen.findByText("Destination not found")).toBeInTheDocument();
    expect(calls.some((call) => call.path.includes("abc"))).toBe(false);
  });

  it("retries after a server error", async () => {
    let fail = true;
    const { user } = setup({
      get: () => (fail ? serverError(500, "Database broke") : { json: activeDestination }),
    });
    expect(await screen.findByText("Database broke")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await heading()).toBeInTheDocument();
  });

  it("shows the saved values, and asks once with Live on", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { reads } = setup();
    await heading();
    expect(nameField()).toHaveValue("Billing");
    expect(urlField()).toHaveValue("https://hooks.example.com/billing");
    expect(timeoutField()).toHaveValue("10000");
    expect(field("Max attempts")).toHaveValue("5");
    expect(headerName()).toHaveValue("Authorization");
    expect(headerValue()).toHaveValue("");
    expect(headerValue()).toHaveAttribute("placeholder", "•••• set");
    expect(headerValue()).toHaveAttribute("autocomplete", "new-password");
    expect(urlField()).toHaveAccessibleDescription(/also sent to a new URL/);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(reads()).toHaveLength(1);
  });
});

describe("the switch", () => {
  it("shows a disabled destination", async () => {
    setup({ destination: disabledDestination });
    await heading("Analytics");
    expect(enabled()).not.toBeChecked();
    expect(screen.getByText("Disabled")).toBeInTheDocument();
    expect(screen.getByText(/new events create none to it/)).toBeInTheDocument();
  });

  it("asks before disabling, and dismissing sends nothing", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(enabled());
    expect(confirmation().getByText(/still finishes/)).toBeInTheDocument();
    await user.click(confirmation().getByRole("button", { name: "Cancel" }));

    noDialog();
    expect(patches()).toHaveLength(0);
    expect(enabled()).toBeChecked();
    await waitFor(() => expect(enabled()).toHaveFocus());
  });

  it("disables only the status, and pauses a waiting row at once", async () => {
    const held = heldResponse({ json: { ...activeDestination, status: "disabled" } });
    const { user, patches } = setup({ patch: held.handler });
    await heading();
    await rowButton();
    await user.click(enabled());
    await user.click(confirmation().getByRole("button", { name: "Disable destination" }));

    await waitFor(() =>
      expect(confirmation().getByRole("button", { name: "Disable destination" })).toBeDisabled(),
    );
    expect(document.getElementById("destination-enabled")).toHaveAttribute("aria-checked", "true");
    await act(async () => held.release());

    expect(await screen.findByText(/new events create none to it/)).toBeInTheDocument();
    expect(patches()[0]!.body).toBe('{"status":"disabled"}');
    expect(enabled()).not.toBeChecked();
    expect(await rowButton(/Paused — destination disabled/)).toBeInTheDocument();
  });

  it("shows a failed disable in the dialog", async () => {
    const { user } = setup({ patch: serverError(500, "Database broke") });
    await heading();
    await user.click(enabled());
    await user.click(confirmation().getByRole("button", { name: "Disable destination" }));

    const alert = await confirmation().findByRole("alert");
    expect(alert).toHaveTextContent("Database broke");
    expect(alert).toHaveTextContent("req-5");
    expect(document.getElementById("destination-enabled")).toHaveAttribute("aria-checked", "true");
    expect(toasts).not.toHaveBeenCalled();
  });

  it("enables without asking, keeping what was typed", async () => {
    const { user, patches } = setup({ destination: disabledDestination });
    await heading("Analytics");
    await user.clear(timeoutField());
    await user.type(timeoutField(), "4000");
    await user.click(enabled());

    await waitFor(() => expect(enabled()).toBeChecked());
    noDialog();
    expect(patches()[0]!.body).toBe('{"status":"active"}');
    expect(screen.queryByText(/new events create none to it/)).not.toBeInTheDocument();
    expect(timeoutField()).toHaveValue("4000");
  });

  it("toasts a failed enable and stays off", async () => {
    const { user } = setup({
      destination: disabledDestination,
      patch: serverError(500, "Database broke"),
    });
    await heading("Analytics");
    await user.click(enabled());

    await waitFor(() => expect(toasts).toHaveBeenCalledTimes(1));
    expect(toasts.mock.calls[0]![0]).toBe("Database broke");
    expect(enabled()).not.toBeChecked();
  });
});

describe("the form", () => {
  it.each([
    ["Name", "Payments", '{"name":"Payments"}'],
    ["URL", "https://hooks.example.com/v2", '{"url":"https://hooks.example.com/v2"}'],
    ["Timeout (ms)", "5000", '{"timeout_ms":5000}'],
    ["Max attempts", "3", '{"max_attempts":3}'],
  ])("sends only %s", async (label, value, body) => {
    const { user, patches } = setup();
    await heading();
    await user.clear(field(label));
    await user.type(field(label), `${value}{Enter}`);

    await waitFor(() => expect(note()).toHaveTextContent("Saved"));
    expect(patches()).toHaveLength(1);
    expect(patches()[0]!.body).toBe(body);
    expect(field(label)).toHaveValue(value);
    expect(field(label)).toHaveFocus();
    expect(form().queryByRole("button", { name: "Discard changes" })).not.toBeInTheDocument();

    await user.type(field(label), "1");
    expect(note()).not.toHaveTextContent("Saved");
  });

  it("sends nothing when nothing changed", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(save());
    await waitFor(() => expect(note()).toHaveTextContent("No changes to save"));

    await user.clear(urlField());
    await user.type(urlField(), activeDestination.url);
    await user.click(save());
    await waitFor(() => expect(note()).toHaveTextContent("No changes to save"));
    expect(patches()).toHaveLength(0);
  });

  it("discards the changes", async () => {
    const { user, patches } = setup();
    await heading();
    await user.type(urlField(), "/v2");
    await user.type(headerValue(), "secret");
    await user.click(form().getByRole("button", { name: "Discard changes" }));

    expect(urlField()).toHaveValue(activeDestination.url);
    expect(headerValue()).toHaveValue("");
    expect(patches()).toHaveLength(0);
  });

  it.each([
    ["URL", "/v2", "Checking DNS…"],
    ["Name", " EU", "Saving…"],
  ])("locks the form while a changed %s is saved", async (label, text, button) => {
    const held = heldResponse({ json: activeDestination });
    const { user, patches } = setup({ patch: held.handler });
    await heading();
    await user.type(field(label), text);
    await user.click(save());

    await waitFor(() => expect(save()).toHaveTextContent(button));
    expect(save()).toHaveAttribute("aria-disabled", "true");
    expect(nameField()).toHaveAttribute("readonly");
    expect(headerValue()).toHaveAttribute("readonly");
    expect(note().textContent).toBe(
      button === "Checking DNS…" ? "The server checks the host name. This can take about 3 s." : "",
    );
    await user.click(save());
    await user.click(enabled());
    await user.click(form().getByRole("button", { name: "Remove auth header" }));
    noDialog();
    expect(patches()).toHaveLength(1);
    await act(async () => held.release());
  });

  it.each([
    [["body", "url"], "URL port is not allowed", () => urlField()],
    [["body", "name"], "Name is odd", () => nameField()],
    [["body", "timeout_ms"], "Timeout is odd", () => timeoutField()],
    [["body", "auth_header", "name"], "Header name is reserved", () => headerName()],
    [["body", "auth_header", "value"], "Value is odd", () => headerValue()],
  ])("puts a 422 under its field (%j)", async (loc, msg, input) => {
    const problem = problemBody(422, "Request validation failed.", {
      errors: [{ loc, msg, type: "value_error" }],
    });
    const { user } = setup({ patch: { status: 422, problem } });
    await heading();
    await user.type(urlField(), "/v2");
    await user.type(headerValue(), "x");
    await user.click(save());

    expect(await screen.findByText(msg)).toBeInTheDocument();
    await waitFor(() => expect(input()).toHaveFocus());
    expect(urlField()).toHaveValue(`${activeDestination.url}/v2`);
    expect(headerValue()).toHaveValue("x");
  });

  it("turns into not found on a 404", async () => {
    let gone = false;
    const { user } = setup({
      get: () => (gone ? serverError(404, "Destination not found.") : { json: activeDestination }),
      patch: () => {
        gone = true;
        return serverError(404, "Destination not found.");
      },
    });
    await heading();
    await user.type(nameField(), " EU{Enter}");
    expect(await screen.findByText("Destination not found")).toBeInTheDocument();
  });

  it("says saving again is safe without a response, and reads again", async () => {
    const { user, reads } = setup({ patch: { networkError: true } });
    await heading();
    await user.type(nameField(), " EU{Enter}");

    expect(await screen.findByText(/Saving again is safe/)).toBeInTheDocument();
    await waitFor(() => expect(reads().length).toBeGreaterThan(1));
    expect(nameField()).toHaveValue("Billing EU");
  });

  it("takes a new server value only for the untouched fields", async () => {
    const { user, patches, changeElsewhere, queryClient } = setup();
    await heading();
    await user.clear(nameField());
    await user.type(nameField(), "Mine");

    changeElsewhere({ timeout_ms: 7000, name: "Theirs" });
    await act(() =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.destinations.detail(activeDestination.id),
      }),
    );

    await waitFor(() => expect(timeoutField()).toHaveValue("7000"));
    expect(nameField()).toHaveValue("Mine");
    await user.click(save());
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patches()[0]!.body).toBe('{"name":"Mine"}');
  });
});

describe("the auth header", () => {
  const remove = () => form().getByRole("button", { name: "Remove auth header" });
  const noRemove = () =>
    expect(form().queryByRole("button", { name: "Remove auth header" })).not.toBeInTheDocument();

  it("keeps it when only the URL is saved", async () => {
    const { user, patches } = setup();
    await heading();
    await user.type(urlField(), "/v2{Enter}");
    await waitFor(() => expect(patches()).toHaveLength(1));
    expect(patches()[0]!.body).not.toContain("auth_header");
  });

  it("replaces it and empties the input", async () => {
    const { user, patches } = setup();
    await heading();
    await user.type(headerValue(), "Bearer new{Enter}");

    await waitFor(() => expect(headerValue()).toHaveValue(""));
    expect(patches()[0]!.body).toBe(
      '{"auth_header":{"name":"Authorization","value":"Bearer new"}}',
    );
    expect(note()).toHaveTextContent("Saved");
  });

  it("needs the value to rename it", async () => {
    const { user, patches } = setup();
    await heading();
    await user.clear(headerName());
    await user.type(headerName(), "X-Api-Key{Enter}");

    expect(await screen.findByText(/Type the value again/)).toBeInTheDocument();
    expect(patches()).toHaveLength(0);
  });

  it("sets it for the first time", async () => {
    const { user, patches } = setup({ destination: disabledDestination });
    await heading("Analytics");
    noRemove();
    await user.type(headerName(), "X-Api-Key");
    await user.type(headerValue(), "k1{Enter}");

    await waitFor(() => expect(headerValue()).toHaveAttribute("placeholder", "•••• set"));
    expect(patches()[0]!.body).toBe('{"auth_header":{"name":"X-Api-Key","value":"k1"}}');
    expect(headerName()).toHaveValue("X-Api-Key");
    expect(headerValue()).toHaveValue("");
    expect(remove()).toBeInTheDocument();
  });

  it("removes it after a confirmation, keeping other changes", async () => {
    const { user, patches } = setup();
    await heading();
    await user.type(nameField(), " EU");
    await user.type(headerValue(), "half typed");
    await user.click(remove());
    expect(confirmation().getByText(/can't be recovered/)).toBeInTheDocument();
    await user.click(confirmation().getByRole("button", { name: "Remove header" }));

    await waitFor(() => expect(headerName()).toHaveFocus());
    expect(patches()[0]!.body).toBe('{"auth_header":null}');
    await waitFor(() => expect(headerName()).toHaveValue(""));
    expect(headerValue()).toHaveValue("");
    expect(headerValue()).not.toHaveAttribute("placeholder");
    expect(nameField()).toHaveValue("Billing EU");
    noRemove();
  });

  it("sends nothing when the removal is dismissed", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(remove());
    await user.click(confirmation().getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(remove()).toHaveFocus());
    expect(patches()).toHaveLength(0);
  });

  it("is listed in the help by name, only when set", async () => {
    setup();
    await heading();
    const help = () => within(screen.getByRole("region", { name: /receives/ }));
    expect(help().getByText("Authorization")).toBeInTheDocument();
    expect(help().getByText("X-Webhook-Observatory-Attempt")).toBeInTheDocument();
    expect(help().getByText(/redirects aren't followed/)).toBeInTheDocument();
  });

  it("is not listed without one", async () => {
    setup({ destination: disabledDestination });
    await heading("Analytics");
    const help = within(screen.getByRole("region", { name: /receives/ }));
    expect(help.queryByText("Authorization")).not.toBeInTheDocument();
    expect(help.getByText("Idempotency-Key")).toBeInTheDocument();
  });
});

describe("the deliveries", () => {
  const sent = (call: { search: string }) => Object.fromEntries(new URLSearchParams(call.search));

  it("asks for the 10 newest of the selected tab", async () => {
    const { user, listCalls, router } = setup();
    await heading();
    await rowButton();
    expect(sent(listCalls()[0]!)).toEqual({
      destination_id: activeDestination.id,
      limit: "10",
    });
    expect(block().getByRole("link", { name: "All deliveries →" })).toHaveAttribute(
      "href",
      `/deliveries?destination_id=${activeDestination.id}`,
    );
    expect(tab("Dead letter, 9 created in the last 7 days")).toBeInTheDocument();

    await user.click(tab(/^Dead letter/));
    expect(await block().findByText("No dead letters")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?status=dead_letter");
    expect(sent(listCalls().at(-1)!)).toMatchObject({ status: "dead_letter", limit: "10" });
    expect(block().getByRole("link", { name: "All deliveries →" })).toHaveAttribute(
      "href",
      `/deliveries?destination_id=${activeDestination.id}&status=dead_letter`,
    );
  });

  it("opens the tab of the URL", async () => {
    const { listCalls } = setup({
      route: `/destinations/${activeDestination.id}?status=retry_scheduled`,
    });
    await heading();
    await rowButton();
    expect(tab("Retry scheduled")).toHaveAttribute("aria-selected", "true");
    expect(sent(listCalls()[0]!)).toMatchObject({ status: "retry_scheduled" });
  });

  it("reads an unknown status as All", async () => {
    setup({ route: `/destinations/${activeDestination.id}?status=nope` });
    await heading();
    expect(tab("All")).toHaveAttribute("aria-selected", "true");
  });

  it("polls only while Live is on", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user, listCalls } = setup();
    await heading();
    await rowButton();
    await act(() => vi.advanceTimersByTimeAsync(4500));
    expect(listCalls().length).toBeGreaterThan(1);

    await user.click(screen.getByRole("button", { name: /^Live/ }));
    const before = listCalls().length;
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(listCalls()).toHaveLength(before);
  });

  it("says why there are none", async () => {
    setup({ deliveries: [] });
    await heading();
    expect(await block().findByText("No deliveries yet")).toBeInTheDocument();
    expect(block().getByText(/linked to this destination/)).toBeInTheDocument();
  });

  it("fails on its own", async () => {
    const { user, patches } = setup({ list: serverError(500, "Deliveries broke") });
    await heading();
    expect(await block().findByText("Deliveries broke")).toBeInTheDocument();
    expect(block().getByRole("button", { name: "Retry" })).toBeInTheDocument();
    await user.type(nameField(), " EU{Enter}");
    await waitFor(() => expect(patches()).toHaveLength(1));
  });
});

describe("the sheet", () => {
  const sheet = () => screen.findByRole("dialog", { name: /Delivery/ });

  it("opens from the keyboard, and closing keeps the tab, the text and the focus", async () => {
    const { user, router } = setup({
      route: `/destinations/${activeDestination.id}?status=retry_scheduled`,
    });
    await heading();
    await user.type(nameField(), " draft");
    const row = await rowButton();
    row.focus();
    await user.keyboard("{Enter}");
    await sheet();
    expect(router.state.location.search).toBe(
      `?status=retry_scheduled&delivery=${retryScheduledDelivery.id}`,
    );

    await user.keyboard("{Escape}");
    await waitFor(noDialog);
    expect(router.state.location.search).toBe("?status=retry_scheduled");
    await waitFor(() => expect(row).toHaveFocus());
    expect(nameField()).toHaveValue("Billing draft");
  });

  it("closes with Back", async () => {
    const { user, router } = setup();
    await heading();
    await user.click(await rowButton());
    await sheet();
    await act(() => router.navigate(-1));
    await waitFor(noDialog);
  });

  it("shows a cancel with Live off, and focuses the tab when the row is gone", async () => {
    const { user } = setup({
      route: `/destinations/${activeDestination.id}?status=retry_scheduled`,
    });
    await heading();
    await user.click(screen.getByRole("button", { name: /^Live/ }));
    await user.click(await rowButton());
    const open = within(await sheet());
    await user.click(await open.findByRole("button", { name: "Cancel" }));
    await user.click(confirmation().getByRole("button", { name: "Cancel delivery" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    await user.keyboard("{Escape}");
    await waitFor(noDialog);

    expect(await block().findByText(/No retry scheduled deliveries/i)).toBeInTheDocument();
    await waitFor(() => expect(tab("Retry scheduled")).toHaveFocus());
  });
});

describe("after a change", () => {
  it("is up to date in the project's table and in the deliveries list", async () => {
    window.HTMLElement.prototype.scrollIntoView = () => {};
    const { user, router } = setup({ route: "/deliveries" });
    // Loads the name index before the change.
    expect(
      await screen.findByRole("button", { name: "Open delivery to Billing, Retry scheduled" }),
    ).toBeInTheDocument();

    await act(() => router.navigate(`/destinations/${activeDestination.id}`));
    await heading();
    await user.clear(nameField());
    await user.type(nameField(), "Invoices{Enter}");
    await heading("Invoices");
    await user.click(enabled());
    await user.click(confirmation().getByRole("button", { name: "Disable destination" }));
    await waitFor(noDialog);

    await act(() => router.navigate("/deliveries"));
    expect(
      await screen.findByRole("button", {
        name: "Open delivery to Invoices, Paused — destination disabled",
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Destination" }));
    expect(await screen.findByRole("menuitem", { name: /Invoices/ })).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await act(() => router.navigate(`/projects/${paymentsProject.id}?tab=destinations`));
    expect(await screen.findByRole("link", { name: "Invoices" })).toBeInTheDocument();
  });
});

describe("breadcrumb", () => {
  const short = activeDestination.id.slice(0, 8);

  it("shows the short id until the destination is there, then its project and name", async () => {
    const held = heldResponse({ json: activeDestination });
    const { callsTo } = setup({ get: held.handler });
    await screen.findByRole("navigation", { name: "breadcrumb" });
    expect(breadcrumb().getByText(short)).toBeInTheDocument();
    expect(callsTo(PROJECT)).toHaveLength(0);
    await act(async () => held.release());

    await heading();
    expect(await breadcrumb().findByRole("link", { name: "Payments" })).toHaveAttribute(
      "href",
      `/projects/${paymentsProject.id}?tab=destinations`,
    );
    expect(breadcrumb().getByText("Billing")).toBeInTheDocument();
    expect(callsTo(PROJECT)).toHaveLength(1);
  });

  it("uses a project that is already cached", async () => {
    const { router, callsTo } = setup({ route: `/projects/${paymentsProject.id}` });
    await heading("Payments");

    await act(() => router.navigate(`/destinations/${activeDestination.id}`));
    await heading();
    expect(breadcrumb().getByRole("link", { name: "Payments" })).toBeInTheDocument();
    expect(callsTo(PROJECT)).toHaveLength(1);
  });

  it("keeps the project's short id when it can't be loaded", async () => {
    setup({ project: serverError(404, "Project not found.") });
    await heading();
    expect(
      breadcrumb().getByRole("link", { name: paymentsProject.id.slice(0, 8) }),
    ).toBeInTheDocument();
  });

  it("keeps the short id on a 404", async () => {
    setup({ get: serverError(404, "Destination not found.") });
    await screen.findByText("Destination not found");
    expect(breadcrumb().getByText(short)).toBeInTheDocument();
    expect(breadcrumb().getByRole("link", { name: "Projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
  });
});
