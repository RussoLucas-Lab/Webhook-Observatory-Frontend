import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/api/query-keys";
import type { components } from "@/api/schema";
import {
  activeDestination,
  activeEndpoint,
  destinationsPage,
  disabledEndpoint,
  endpointsPage,
  eventDetailSample,
  eventItem,
  eventsPage,
  paymentsProject,
  projectsPage,
  revokedEndpoint,
  sampleDestinations,
  sampleEndpoints,
} from "@/test/fixtures";
import {
  heldResponse,
  problemBody,
  stubFetch,
  type StubCall,
  type StubHandler,
} from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
// Preloads the lazy route chunks so the first tests do not time out on the import.
import "@/features/events/EventsPage";
import "@/features/events/detail/EventDetailPage";
import "./ProjectDetailPage";
import "./ProjectsPage";

type Schemas = components["schemas"];

const ID = paymentsProject.id;
const DETAIL = `/api/v1/projects/${ID}`;
const event = { ...eventItem(1, "2026-12-10T14:00:00.000000Z"), project_id: ID };
const linksPath = (id: string) => `GET /api/v1/endpoints/${id}/destinations`;

interface Options {
  route?: string;
  project?: StubHandler;
  patch?: StubHandler;
  endpoints?: StubHandler;
  destinations?: StubHandler;
  events?: StubHandler;
  links?: Schemas["DestinationRead"][];
  createDestination?: StubHandler;
}

function setup({
  route = `/projects/${ID}`,
  project,
  patch,
  endpoints = { json: endpointsPage(sampleEndpoints) },
  destinations = { json: destinationsPage(sampleDestinations) },
  events = { json: eventsPage([]) },
  links = [],
  createDestination = { status: 201, json: activeDestination },
}: Options = {}) {
  // What the API holds: a successful PATCH changes it.
  let stored = paymentsProject;
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": () => ({ json: projectsPage([stored]) }),
    [`GET ${DETAIL}`]: project ?? (() => ({ json: stored })),
    [`PATCH ${DETAIL}`]:
      patch ??
      ((call) => {
        stored = { ...stored, ...(JSON.parse(call.body!) as Partial<typeof stored>) };
        return { json: stored };
      }),
    [`GET ${DETAIL}/endpoints`]: endpoints,
    [`GET ${DETAIL}/destinations`]: destinations,
    [`POST ${DETAIL}/destinations`]: createDestination,
    "GET /api/v1/events": events,
    [`GET /api/v1/events/${event.id}`]: {
      json: { ...eventDetailSample, id: event.id, deliveries: [] },
    },
    [linksPath(activeEndpoint.id)]: { json: destinationsPage(links) },
    [linksPath(disabledEndpoint.id)]: { json: destinationsPage([]) },
  });
  const app = renderApp({ route });
  const callsTo = (path: string, method = "GET") =>
    stub.calls.filter((call) => call.method === method && call.path === path);
  const patches = () => callsTo(DETAIL, "PATCH");
  return { ...app, calls: stub.calls, callsTo, patches, user: userEvent.setup() };
}

const rows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
const breadcrumb = () => within(screen.getByRole("navigation", { name: "breadcrumb" }));
const heading = (name: string) => screen.findByRole("heading", { level: 1, name });
const tab = (name: string) => screen.getByRole("tab", { name });
const nameInput = () => screen.getByLabelText("Name");
const descriptionInput = () => screen.getByLabelText("Description (optional)");
const save = () => screen.getByRole("button", { name: "Save" });

async function edit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Edit" }));
  await waitFor(() => expect(nameInput()).toHaveFocus());
}

beforeEach(() => seedSession());
afterEach(() => vi.useRealTimers());

describe("loading the project", () => {
  const resourceCalls = (calls: StubCall[]) =>
    calls.filter((call) => call.path.startsWith(`${DETAIL}/`));

  it("shows not found on a 404, without asking for the tabs", async () => {
    const { calls } = setup({
      project: { status: 404, problem: problemBody(404, "Project not found.") },
    });
    expect(await screen.findByText("Project not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(screen.queryByText(/retention/)).not.toBeInTheDocument();
    expect(breadcrumb().getByText(ID.slice(0, 8))).toBeInTheDocument();
    expect(resourceCalls(calls)).toHaveLength(0);
  });

  it("sends no request for a malformed id", async () => {
    const { calls } = setup({ route: "/projects/abc" });
    expect(await screen.findByText("Project not found")).toBeInTheDocument();
    expect(calls.some((call) => call.path.includes("abc"))).toBe(false);
  });

  it("retries after a server error", async () => {
    let fail = true;
    const { user } = setup({
      project: () =>
        fail
          ? { status: 500, problem: problemBody(500, "Database broke") }
          : { json: paymentsProject },
    });
    expect(await screen.findByText("Database broke")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await heading("Payments")).toBeInTheDocument();
  });

  it("shows the short id in the breadcrumb until the name is there", async () => {
    const project = heldResponse({ json: paymentsProject });
    const { callsTo } = setup({ project: project.handler });
    await screen.findByRole("navigation", { name: "breadcrumb" });
    expect(breadcrumb().getByText(ID.slice(0, 8))).toBeInTheDocument();
    project.release();
    expect(await breadcrumb().findByText("Payments")).toBeInTheDocument();
    expect(breadcrumb().getByRole("link", { name: "Projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(callsTo(DETAIL)).toHaveLength(1);
  });
});

describe("editing", () => {
  it("sends only the name", async () => {
    const { user, patches } = setup();
    await edit(user);
    await user.clear(nameInput());
    await user.type(nameInput(), "Payments EU{Enter}");

    expect(await heading("Payments EU")).toBeInTheDocument();
    expect(patches()).toHaveLength(1);
    expect(patches()[0]!.body).toBe('{"name":"Payments EU"}');
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
  });

  it("sends only a changed or cleared description", async () => {
    const { user, patches } = setup();
    await edit(user);
    await user.clear(descriptionInput());
    await user.type(descriptionInput(), "Line one{Enter}Line two");
    await user.click(save());
    await screen.findByRole("button", { name: "Edit" });
    expect(patches()[0]!.body).toBe('{"description":"Line one\\nLine two"}');

    await edit(user);
    await user.clear(descriptionInput());
    await user.click(save());
    await screen.findByRole("button", { name: "Edit" });
    expect(patches()[1]!.body).toBe('{"description":null}');
  });

  it("sends nothing when nothing changed, or on Cancel", async () => {
    const { user, patches } = setup();
    await edit(user);
    await user.click(save());
    await edit(user);
    await user.type(nameInput(), " draft");
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await heading("Payments")).toBeInTheDocument();
    expect(patches()).toHaveLength(0);
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus());
  });

  it("keeps the typed text through a refetch", async () => {
    const { user, queryClient } = setup();
    await edit(user);
    await user.type(nameInput(), " draft");
    await act(() =>
      queryClient.refetchQueries({ queryKey: queryKeys.projects.detail(ID), exact: true }),
    );
    expect(nameInput()).toHaveValue("Payments draft");
  });

  it("puts a 422 under its field", async () => {
    const problem = problemBody(422, "Request validation failed.", {
      errors: [{ loc: ["body", "name"], msg: "Name is taken", type: "value_error" }],
    });
    const { user } = setup({ patch: { status: 422, problem } });
    await edit(user);
    await user.type(nameInput(), "!{Enter}");
    expect(await screen.findByText("Name is taken")).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Payments!");
    expect(nameInput()).toHaveFocus();
  });

  it("says saving again is safe without a response", async () => {
    const { user } = setup({ patch: { networkError: true } });
    await edit(user);
    await user.type(nameInput(), "!{Enter}");
    expect(await screen.findByText(/Saving again is safe/)).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Payments!");
  });

  it("turns into not found on a 404", async () => {
    const { user } = setup({
      patch: { status: 404, problem: problemBody(404, "Project not found.") },
    });
    await edit(user);
    await user.type(nameInput(), "!{Enter}");
    expect(await screen.findByText("Project not found")).toBeInTheDocument();
  });

  it("shows the new name everywhere", async () => {
    const { user, router, callsTo } = setup();
    await screen.findByRole("table");
    await edit(user);
    await user.clear(nameInput());
    await user.type(nameInput(), "Payments EU{Enter}");
    expect(await breadcrumb().findByText("Payments EU")).toBeInTheDocument();
    expect(callsTo(`${DETAIL}/endpoints`)).toHaveLength(1);

    await user.click(breadcrumb().getByRole("link", { name: "Projects" }));
    // Wait for the list first: the breadcrumb being left also has a "link" with that name.
    await heading("Projects");
    expect(await screen.findByRole("link", { name: "Payments EU" })).toHaveAttribute(
      "href",
      `/projects/${ID}`,
    );

    await act(() => router.navigate("/events"));
    await user.click(await screen.findByRole("button", { name: "Filter" }));
    await user.click(await screen.findByRole("menuitem", { name: "Project" }));
    // jsdom lacks what Radix Select needs: open it with the keyboard and stub the scrolling.
    Element.prototype.scrollIntoView = () => {};
    act(() => screen.getByRole("combobox", { name: "Project" }).focus());
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("option", { name: "Payments EU" })).toBeInTheDocument();
  });
});

describe("tabs", () => {
  it("opens the tab of the URL, and endpoints for an unknown one", async () => {
    setup({ route: `/projects/${ID}?tab=destinations` });
    expect(await screen.findByRole("link", { name: "Billing" })).toBeInTheDocument();
    expect(tab("Destinations")).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("link", { name: "orders" })).not.toBeInTheDocument();
  });

  it("falls back to endpoints", async () => {
    setup({ route: `/projects/${ID}?tab=nope` });
    expect(await screen.findByRole("link", { name: "orders" })).toBeInTheDocument();
    expect(tab("Endpoints")).toHaveAttribute("aria-selected", "true");
  });

  it("goes back to the list, not through the tabs", async () => {
    const { user, router } = setup({ route: "/projects" });
    await user.click(await screen.findByRole("link", { name: "Payments" }));
    await screen.findByRole("link", { name: "orders" });
    await user.click(tab("Destinations"));
    await user.click(tab("Events"));
    expect(router.state.location.search).toBe("?tab=events");
    await act(() => router.navigate(-1));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects"));
  });

  it("returns from an event to the Events tab", async () => {
    const { user, router } = setup({
      route: `/projects/${ID}?tab=events`,
      events: { json: eventsPage([event]) },
    });
    await user.click(await screen.findByRole("link", { name: /^Event e0000000,/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/events/${event.id}`));
    await act(() => router.navigate(-1));
    await screen.findByRole("button", { name: "Edit" });
    expect(tab("Events")).toHaveAttribute("aria-selected", "true");
  });

  it("moves with the arrows without selecting or requesting", async () => {
    const { user, callsTo } = setup();
    await screen.findByRole("table");
    act(() => tab("Endpoints").focus());
    await user.keyboard("{ArrowRight}");
    expect(tab("Destinations")).toHaveFocus();
    expect(tab("Endpoints")).toHaveAttribute("aria-selected", "true");
    expect(callsTo(`${DETAIL}/destinations`)).toHaveLength(0);
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("link", { name: "Billing" })).toBeInTheDocument();
  });
});

describe("tables", () => {
  const rowOf = (name: string) => screen.getByRole("link", { name }).closest("tr")!;

  it("shows the sample endpoints", async () => {
    setup();
    await screen.findByRole("table");
    expect(rows()).toHaveLength(3);
    const orders = within(rowOf("orders"));
    for (const text of ["Active", "Ab3dE9xQ••••", "Yes", "X-Event-Id"]) {
      expect(orders.getByText(text)).toBeInTheDocument();
    }
    const refunds = within(rowOf("refunds (sandbox)"));
    for (const text of ["Disabled", "No", "—"]) {
      expect(refunds.getByText(text)).toBeInTheDocument();
    }
    expect(within(rowOf("legacy")).getByText("Revoked")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "orders" })).toHaveAttribute(
      "href",
      `/endpoints/${activeEndpoint.id}`,
    );
  });

  it("shows the sample destinations", async () => {
    setup({ route: `/projects/${ID}?tab=destinations` });
    await screen.findByRole("table");
    const billing = within(rowOf("Billing"));
    for (const text of ["Active", "10.0 s", "5", "Authorization", activeDestination.url]) {
      expect(billing.getByText(text)).toBeInTheDocument();
    }
    const analytics = within(rowOf("Analytics"));
    for (const text of ["Disabled", "3.0 s", "3", "none"]) {
      expect(analytics.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Billing" })).toHaveAttribute(
      "href",
      `/destinations/${activeDestination.id}`,
    );
  });

  it("loads more endpoints", async () => {
    const { user } = setup({
      endpoints: (call) =>
        call.search.includes("cursor=c2")
          ? { json: endpointsPage([revokedEndpoint]) }
          : { json: endpointsPage([activeEndpoint], "c2") },
    });
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("link", { name: "legacy" })).toBeInTheDocument();
    expect(rows()).toHaveLength(2);
  });

  it("keeps the other tabs working when one fails", async () => {
    const { user } = setup({
      route: `/projects/${ID}?tab=destinations`,
      destinations: { status: 500, problem: problemBody(500, "Destinations broke") },
    });
    expect(await screen.findByText("Destinations broke")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    await user.click(tab("Endpoints"));
    expect(await screen.findByRole("link", { name: "orders" })).toBeInTheDocument();
  });
});

describe("events tab", () => {
  const route = `/projects/${ID}?tab=events&delivery_status=failed`;

  it("asks only for the project and links to Events", async () => {
    const { callsTo } = setup({ route, events: { json: eventsPage([event]) } });
    await screen.findByRole("table");
    for (const call of callsTo("/api/v1/events")) {
      expect(call.search).toBe(`?project_id=${ID}&limit=50`);
    }
    expect(screen.getByRole("link", { name: "Open in Events" })).toHaveAttribute(
      "href",
      `/events?project_id=${ID}`,
    );
  });

  it("adds new events while Live is on", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let items = [event];
    setup({ route, events: () => ({ json: eventsPage(items) }) });
    await screen.findByRole("table");
    items = [{ ...eventItem(2, "2026-12-10T15:00:00.000000Z"), project_id: ID }, event];
    await act(() => vi.advanceTimersByTimeAsync(4500));
    await waitFor(() => expect(rows()).toHaveLength(2));
  });
});

describe("setup guide", () => {
  const steps = () =>
    within(screen.getByRole("list", { name: "Setup steps" })).getAllByRole("listitem");
  const guide = () => screen.findByRole("list", { name: "Setup steps" });
  const createDestination = () => screen.queryByRole("button", { name: "Create destination" });
  const noApiRequest = () =>
    expect(screen.queryByRole("button", { name: "Copy API request" })).not.toBeInTheDocument();
  const createButton = () => screen.queryByRole("button", { name: "Create endpoint" });
  const empty = {
    endpoints: { json: endpointsPage([]) },
    destinations: { json: destinationsPage([]) },
  };

  it.each([
    ["", "No endpoints yet"],
    ["?tab=destinations", "No destinations yet"],
    ["?tab=events", "No events yet"],
  ])("offers to create the first endpoint of a new project (%s)", async (search, title) => {
    const { user } = setup({ route: `/projects/${ID}${search}`, ...empty });
    expect(await screen.findByText(title)).toBeInTheDocument();
    await guide();
    await waitFor(() => expect(steps()[1]).toHaveAttribute("aria-current", "step"));
    expect(steps()[0]).toHaveTextContent("(Done)");
    noApiRequest();
    expect(createDestination()).not.toBeInTheDocument();

    await user.click(createButton()!);
    expect(await screen.findByRole("dialog", { name: "New endpoint" })).toBeInTheDocument();
  });

  it.each([
    ["?tab=destinations", "Destinations"],
    ["?tab=events", "Events"],
  ])("creates the missing destination from %s and moves on", async (search, name) => {
    let items: Schemas["DestinationRead"][] = [];
    const { user } = setup({
      route: `/projects/${ID}${search}`,
      destinations: () => ({ json: destinationsPage(items) }),
      createDestination: () => {
        items = [activeDestination];
        return { status: 201, json: activeDestination };
      },
    });
    await guide();
    await waitFor(() => expect(steps()[2]).toHaveAttribute("aria-current", "step"));
    expect(createButton()).not.toBeInTheDocument();
    noApiRequest();

    await user.click(createDestination()!);
    const dialog = within(await screen.findByRole("dialog", { name: "New destination" }));
    await user.type(dialog.getByLabelText("Name"), "Billing");
    await user.type(dialog.getByLabelText("URL"), "https://hooks.example.com/billing{Enter}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(tab(name)).toHaveAttribute("aria-selected", "true");
    if (name === "Events") {
      await waitFor(() => expect(steps()[3]).toHaveAttribute("aria-current", "step"));
      expect(steps()[2]).toHaveTextContent("(Done)");
    } else {
      expect(await screen.findByRole("table")).toHaveTextContent("Billing");
    }
    noApiRequest();
  });

  it("sends to the newest active endpoint to link", async () => {
    setup({
      route: `/projects/${ID}?tab=events`,
      endpoints: { json: endpointsPage([disabledEndpoint, activeEndpoint]) },
    });
    await guide();
    expect(steps()[3]).toHaveAttribute("aria-current", "step");
    expect(screen.getByRole("link", { name: "Link a destination to orders" })).toHaveAttribute(
      "href",
      `/endpoints/${activeEndpoint.id}`,
    );
    expect(createButton()).not.toBeInTheDocument();
    noApiRequest();
    expect(createDestination()).not.toBeInTheDocument();
  });

  it("sends to the newest endpoint when none is active", async () => {
    setup({
      route: `/projects/${ID}?tab=events`,
      endpoints: { json: endpointsPage([revokedEndpoint, disabledEndpoint]) },
    });
    await guide();
    expect(
      screen.getByRole("link", { name: `Link a destination to ${disabledEndpoint.name}` }),
    ).toBeInTheDocument();
  });

  it("is not shown once everything is done", async () => {
    setup({ route: `/projects/${ID}?tab=events`, links: [activeDestination] });
    expect(await screen.findByText(/sent to an ingest URL/)).toBeInTheDocument();
    expect(screen.getByText("No events yet")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Setup steps" })).not.toBeInTheDocument();
  });

  it("leaves a failed check unmarked and without an error", async () => {
    setup({
      destinations: { status: 500, problem: problemBody(500, "Destinations broke") },
      endpoints: { json: endpointsPage([]) },
    });
    await guide();
    await waitFor(() => expect(steps()[2]).toHaveTextContent("(Not checked)"));
    expect(createButton()).toBeInTheDocument();
    expect(screen.queryByText("Destinations broke")).not.toBeInTheDocument();
  });

  it("asks for no links when there are events", async () => {
    const { calls } = setup({
      route: `/projects/${ID}?tab=events`,
      events: { json: eventsPage([event]) },
    });
    await screen.findByRole("table");
    expect(calls.some((call) => call.path.startsWith("/api/v1/endpoints/"))).toBe(false);
  });
});
