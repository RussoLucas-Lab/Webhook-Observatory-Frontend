import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  activeDestination,
  activeEndpoint,
  deadLetterDelivery,
  deliveriesPage,
  destinationsPage,
  endpointsPage,
  eventDetailSample,
  eventsPage,
  eventSummaries,
  paymentsProject,
  projectsPage,
  retryScheduledDelivery,
  sampleAttempts,
  statsOverview,
  statsTimeseries,
} from "@/test/fixtures";
import { problemBody, stubFetch, type StubHandler } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
import { getSession } from "./session-store";
// Preloads the lazy route chunks so the first tests do not time out on the import.
import "@/features/dashboard/DashboardPage";
import "@/features/deliveries/DeliveriesPage";
import "@/features/deliveries/detail/DeliveryDetailPage";
import "@/features/destinations/DestinationDetailPage";
import "@/features/endpoints/EndpointDetailPage";
import "@/features/events/detail/EventDetailPage";
import "@/features/events/EventsPage";
import "@/features/projects/ProjectDetailPage";
import "@/features/projects/ProjectsPage";

const PROJECT = `/api/v1/projects/${paymentsProject.id}`;
const endpoint = {
  ...activeEndpoint,
  has_signature_secret: true,
  signature_header: "X-Signature",
};
const destination = {
  ...activeDestination,
  has_auth_header: true,
  auth_header_name: "Authorization",
};
const ENDPOINT = `/api/v1/endpoints/${endpoint.id}`;
const DESTINATION = `/api/v1/destinations/${destination.id}`;
const deliveries = [retryScheduledDelivery, deadLetterDelivery].map((delivery) => ({
  ...delivery,
  destination_id: destination.id,
}));
const waiting = deliveries[0]!;
const EVENT = `/api/v1/events/${eventDetailSample.id}`;

/** Every `GET` of every screen. Anything else makes `stubFetch` throw. */
function stubApi({
  empty = false,
  routes = {},
}: { empty?: boolean; routes?: Record<string, StubHandler> } = {}) {
  const items = <T,>(list: T[]) => (empty ? [] : list);
  return stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": { json: projectsPage(items([paymentsProject])) },
    [`GET ${PROJECT}`]: { json: paymentsProject },
    [`GET ${PROJECT}/endpoints`]: { json: endpointsPage(items([endpoint])) },
    [`GET ${PROJECT}/destinations`]: { json: destinationsPage(items([destination])) },
    [`GET ${ENDPOINT}`]: { json: endpoint },
    [`GET ${ENDPOINT}/destinations`]: { json: destinationsPage([destination]) },
    [`GET /api/v1/endpoints/${eventDetailSample.endpoint_id}/destinations`]: {
      json: destinationsPage([destination]),
    },
    [`GET ${DESTINATION}`]: { json: destination },
    "GET /api/v1/events": { json: eventsPage(eventSummaries) },
    [`GET ${EVENT}`]: { json: eventDetailSample },
    [`GET ${EVENT}/body`]: { text: "body" },
    "GET /api/v1/deliveries": { json: deliveriesPage(deliveries) },
    [`GET /api/v1/deliveries/${waiting.id}`]: { json: waiting },
    [`GET /api/v1/deliveries/${waiting.id}/attempts`]: { json: { items: sampleAttempts } },
    [`GET /api/v1/deliveries/${deadLetterDelivery.id}`]: { json: deliveries[1] },
    [`GET /api/v1/deliveries/${deadLetterDelivery.id}/attempts`]: { json: { items: [] } },
    "GET /api/v1/stats/overview": { json: statsOverview },
    "GET /api/v1/stats/timeseries": { json: statsTimeseries },
    ...routes,
  });
}

afterEach(() => vi.restoreAllMocks());

const WRITE_DIALOGS = '[data-slot="dialog-content"], [data-slot="alert-dialog-content"]';

interface Screen {
  route: string;
  /** Controls that must be there, and disabled. */
  disabled: RegExp[];
  empty?: boolean;
}

const SCREENS: Screen[] = [
  { route: "/events", disabled: [] },
  { route: `/events/${eventDetailSample.id}`, disabled: [/^Replay$/] },
  { route: "/deliveries", disabled: [/^Cancel delivery to/, /^Replay event/] },
  { route: `/deliveries?delivery=${waiting.id}`, disabled: [/^Cancel$/, /^Replay event$/] },
  { route: `/deliveries/${waiting.id}`, disabled: [/^Cancel$/, /^Replay event$/] },
  { route: "/dashboard", disabled: [] },
  { route: "/projects", disabled: [/^New project$/] },
  { route: "/projects", disabled: [/^New project$/, /^Create project$/], empty: true },
  { route: `/projects/${paymentsProject.id}`, disabled: [/^Edit$/, /^New endpoint$/] },
  {
    route: `/projects/${paymentsProject.id}?tab=destinations`,
    disabled: [/^Edit$/, /^New destination$/],
  },
  { route: `/projects/${paymentsProject.id}`, disabled: [/^Create endpoint$/], empty: true },
  {
    route: `/endpoints/${endpoint.id}`,
    disabled: [/^Revoke$/, /^Change$/, /^Remove$/, /^Unlink /, /^Link destination$/],
  },
  {
    route: `/destinations/${destination.id}`,
    disabled: [/^Save changes$/, /^Remove auth header$/],
  },
];

describe("no screen can write", () => {
  it.each(SCREENS)("$route (empty: $empty)", async ({ route, disabled, empty }) => {
    seedSession({ access: "read_only" });
    const { calls } = stubApi({ empty });
    renderApp({ route });
    await screen.findByText("Read-only");
    for (const name of disabled) {
      for (const control of await screen.findAllByRole("button", { name })) {
        expect(control).toHaveAttribute("aria-disabled", "true");
      }
    }
    if (disabled.length === 0) await screen.findByRole("heading", { level: 1 });
    for (const toggle of screen.queryAllByRole("switch", { name: "Enabled" })) {
      expect(toggle).toHaveAttribute("aria-disabled", "true");
    }

    for (const control of document.querySelectorAll('button, [role="switch"]')) {
      if (!control.isConnected) continue;
      fireEvent.click(control);
      expect(document.querySelector(WRITE_DIALOGS)).toBeNull();
      expect(screen.queryByRole("form", { name: "Edit project" })).toBeNull();
      expect(screen.queryByRole("combobox", { name: "Filter destinations" })).toBeNull();
    }
    expect(calls.filter((call) => call.method !== "GET")).toEqual([]);
  });
});

describe("a read-only session", () => {
  it("doesn't open the row of a disabled row action", async () => {
    seedSession({ access: "read_only" });
    stubApi();
    const user = userEvent.setup();
    const { router } = renderApp({ route: "/deliveries" });
    await user.click((await screen.findAllByRole("button", { name: /^Replay event/ }))[0]!);
    expect(router.state.location.search).toBe("");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the destination's values and sends nothing on Enter", async () => {
    seedSession({ access: "read_only" });
    const { calls } = stubApi();
    const user = userEvent.setup();
    renderApp({ route: `/destinations/${destination.id}` });
    const url = await screen.findByRole("textbox", { name: "URL" });
    expect(url).toHaveValue(destination.url);
    expect(url).toHaveAttribute("readonly");
    await user.type(url, "x{Enter}");
    expect(url).toHaveValue(destination.url);
    expect(calls.filter((call) => call.method !== "GET")).toEqual([]);
  });

  it("still downloads a body", async () => {
    seedSession({ access: "read_only" });
    const { calls } = stubApi();
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const user = userEvent.setup();
    renderApp({ route: `/events/${eventDetailSample.id}` });
    await user.click(await screen.findByRole("button", { name: /Download/ }));
    await waitFor(() => expect(calls.some((call) => call.path === `${EVENT}/body`)).toBe(true));
  });
});

describe("the label", () => {
  it("can be focused and explains itself", async () => {
    seedSession({ access: "read_only" });
    stubApi();
    renderApp({ route: "/events" });
    fireEvent.focus(await screen.findByText("Read-only"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "This key can look at everything and change nothing",
    );
  });

  it("isn't shown to the admin, whose Replay opens the dialog", async () => {
    seedSession();
    stubApi();
    const user = userEvent.setup();
    renderApp({ route: `/events/${eventDetailSample.id}` });
    await user.click(await screen.findByRole("button", { name: "Replay" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByText("Read-only")).not.toBeInTheDocument();
  });
});

describe("an unexpected 403", () => {
  it("shows the API's message and keeps the session", async () => {
    seedSession();
    const toasts = vi.spyOn(toast, "error").mockReturnValue("t");
    stubApi({
      routes: {
        [`PATCH ${ENDPOINT}`]: {
          status: 403,
          problem: problemBody(403, "This API key is read-only."),
          headers: { "X-Request-ID": "req-403" },
        },
      },
    });
    const user = userEvent.setup();
    const { router } = renderApp({ route: `/endpoints/${endpoint.id}` });
    await user.click(await screen.findByRole("switch", { name: "Enabled" }));
    await waitFor(() => expect(toasts).toHaveBeenCalled());
    const [message, options] = toasts.mock.calls[0]!;
    expect(message).toMatch("This API key is read-only.");
    expect(JSON.stringify(options?.description)).toContain("req-403");
    expect(getSession()).not.toBeNull();
    expect(router.state.location.pathname).toBe(`/endpoints/${endpoint.id}`);
  });
});
