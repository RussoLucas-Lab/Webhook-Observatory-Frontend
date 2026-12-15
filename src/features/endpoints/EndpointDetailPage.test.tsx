import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { components } from "@/api/schema";
import {
  activeDestination,
  activeEndpoint,
  destinationsPage,
  disabledDestination,
  disabledEndpoint,
  endpointsPage,
  eventItem,
  eventsPage,
  paymentsProject,
  projectsPage,
  revokedEndpoint,
} from "@/test/fixtures";
import { heldResponse, problemBody, stubFetch, type StubHandler } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
// Preloads the lazy route chunks so the first tests do not time out on the import.
import "@/features/events/EventsPage";
import "@/features/projects/ProjectDetailPage";
import "./EndpointDetailPage";

type Schemas = components["schemas"];
type Endpoint = Schemas["EndpointRead"];

const PROJECT = `/api/v1/projects/${paymentsProject.id}`;
const DESTINATIONS = `${PROJECT}/destinations`;
const CONFLICT = "Endpoint is revoked and cannot be changed.";
const REVOKED = { status: "revoked", revoked_at: "2026-12-10T15:00:00.000000Z" } as const;

interface Options {
  endpoint?: Endpoint;
  /** Ids of the destinations linked at the start. */
  linked?: string[];
  destinations?: Schemas["DestinationRead"][];
  get?: StubHandler;
  destinationList?: StubHandler;
  patch?: StubHandler;
  revoke?: StubHandler;
  put?: StubHandler;
  remove?: StubHandler;
  events?: StubHandler;
}

/** An API that remembers what was written to one endpoint. */
function setup({
  endpoint = activeEndpoint,
  linked = [activeDestination.id],
  destinations = [activeDestination, disabledDestination],
  get,
  destinationList,
  patch,
  revoke,
  put,
  remove,
  events = { json: eventsPage([]) },
}: Options = {}) {
  let stored = endpoint;
  let links = [...linked];
  const path = `/api/v1/endpoints/${endpoint.id}`;
  const linkedList = () => destinations.filter((item) => links.includes(item.id));
  const linkRoutes = Object.fromEntries(
    destinations.flatMap((destination) => [
      [
        `PUT ${path}/destinations/${destination.id}`,
        put ??
          (() => {
            links.push(destination.id);
            return { status: 204 };
          }),
      ],
      [
        `DELETE ${path}/destinations/${destination.id}`,
        remove ??
          (() => {
            links = links.filter((id) => id !== destination.id);
            return { status: 204 };
          }),
      ],
    ]),
  );
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": { json: projectsPage([paymentsProject]) },
    [`GET ${PROJECT}`]: { json: paymentsProject },
    [`GET ${PROJECT}/endpoints`]: () => ({ json: endpointsPage([stored]) }),
    [`GET ${DESTINATIONS}`]: destinationList ?? { json: destinationsPage(destinations) },
    [`GET ${path}`]: get ?? (() => ({ json: stored })),
    [`PATCH ${path}`]:
      patch ??
      ((call) => {
        const { signature_secret: secret, ...rest } = JSON.parse(
          call.body!,
        ) as Schemas["EndpointUpdate"];
        stored = { ...stored, ...(rest as Partial<Endpoint>) };
        if (secret !== undefined) stored.has_signature_secret = secret !== null;
        return { json: stored };
      }),
    [`POST ${path}/revoke`]:
      revoke ??
      (() => {
        stored = { ...stored, ...REVOKED };
        return { json: stored };
      }),
    [`GET ${path}/destinations`]: () => ({ json: destinationsPage(linkedList()) }),
    "GET /api/v1/events": events,
    ...linkRoutes,
  });
  const app = renderApp({ route: `/endpoints/${endpoint.id}` });
  const callsTo = (target: string, method = "GET") =>
    stub.calls.filter((call) => call.method === method && call.path === target);
  return {
    ...app,
    user: userEvent.setup(),
    calls: stub.calls,
    callsTo,
    path,
    reads: () => callsTo(path),
    patches: () => callsTo(path, "PATCH"),
    revokes: () => callsTo(`${path}/revoke`, "POST"),
    linkReads: () => callsTo(`${path}/destinations`),
    /** Revokes it behind the screen's back. */
    revokeElsewhere: () => {
      stored = { ...stored, ...REVOKED };
    },
  };
}

type User = ReturnType<typeof userEvent.setup>;

const heading = (name = "orders") => screen.findByRole("heading", { level: 1, name });
const card = (name: string) => within(screen.getByRole("region", { name }));
const signature = () => card("Signature verification");
const dedup = () => card("Deduplication");
const links = () => card("Linked destinations");
const enabled = () => screen.getByRole("switch", { name: "Enabled" });
const breadcrumb = () => within(screen.getByRole("navigation", { name: "breadcrumb" }));
const dialog = () => within(screen.getByRole("dialog"));
const confirmation = () => within(screen.getByRole("alertdialog"));
const noDialog = () => {
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
};
const save = () => dialog().getByRole("button", { name: /^Sav/ });
const noControls = () => {
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", {
      name: /^(Revoke|Set secret|Change|Remove|Link destination|Unlink .*)$/,
    }),
  ).not.toBeInTheDocument();
};
const conflict = {
  status: 409,
  problem: problemBody(409, CONFLICT),
  headers: { "X-Request-ID": "req-9" },
};
const linkButton = () => links().findByRole("button", { name: "Link destination" });
const unlinkButton = (name: string) => links().findByRole("button", { name: `Unlink ${name}` });

async function openCombobox(user: User) {
  await user.click(await linkButton());
  return screen.findByRole("combobox", { name: "Filter destinations" });
}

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

/** An error toast with that message, and the request id when there is one. */
async function toasted(message: string | RegExp, requestId?: string) {
  await waitFor(() => expect(toasts).toHaveBeenCalled());
  const [text, options] = toasts.mock.calls[0]!;
  expect(text).toMatch(message);
  if (requestId) expect(JSON.stringify(options?.description)).toContain(requestId);
  expect(toasts).toHaveBeenCalledTimes(1);
}

describe("loading", () => {
  const dependents = (calls: { path: string }[]) =>
    calls.filter((call) => call.path.endsWith("/destinations") || call.path === "/api/v1/events");

  it("shows not found on a 404, without asking for links or events", async () => {
    const { calls } = setup({
      get: { status: 404, problem: problemBody(404, "Endpoint not found.") },
    });
    expect(await screen.findByText("Endpoint not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(screen.queryByText(/retention/)).not.toBeInTheDocument();
    expect(breadcrumb().getByText(activeEndpoint.id.slice(0, 8))).toBeInTheDocument();
    expect(dependents(calls)).toHaveLength(0);
  });

  it("sends no request for a malformed id", async () => {
    const { calls } = setup({ endpoint: { ...activeEndpoint, id: "abc" } });
    expect(await screen.findByText("Endpoint not found")).toBeInTheDocument();
    expect(calls.some((call) => call.path.includes("abc"))).toBe(false);
  });

  it("retries after a server error", async () => {
    let fail = true;
    const { user, calls } = setup({
      get: () =>
        fail
          ? { status: 500, problem: problemBody(500, "Database broke") }
          : { json: activeEndpoint },
    });
    expect(await screen.findByText("Database broke")).toBeInTheDocument();
    expect(dependents(calls)).toHaveLength(0);
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await heading()).toBeInTheDocument();
  });

  it("shows the sample endpoint, with its URL masked", async () => {
    setup();
    await heading();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(enabled()).toBeChecked();
    expect(card("Ingest URL").getByText(/\/ingest\/Ab3dE9xQ/)).toHaveTextContent(
      "…/ingest/Ab3dE9xQ••••",
    );
    expect(card("Ingest URL").queryByRole("button")).not.toBeInTheDocument();
    expect(signature().getByText("Signed")).toBeInTheDocument();
    expect(signature().getByText("X-Signature")).toBeInTheDocument();
    expect(dedup().getByText("X-Event-Id")).toBeInTheDocument();
  });
});

describe("enable switch", () => {
  it("disables, and changes only when the API answers", async () => {
    const held = heldResponse({ json: { ...activeEndpoint, status: "disabled" } });
    const { user, patches } = setup({ patch: held.handler });
    await heading();
    await user.click(enabled());

    expect(enabled()).toBeChecked();
    // aria-disabled, not disabled: the focus stays on the switch while it saves.
    await waitFor(() => expect(enabled()).toHaveAttribute("aria-disabled", "true"));
    expect(enabled()).toHaveFocus();
    expect(patches()[0]!.body).toBe('{"status":"disabled"}');

    held.release();
    await waitFor(() => expect(enabled()).not.toBeChecked());
    expect(screen.getByText("Disabled")).toBeInTheDocument();
    expect(screen.getByText(/ingest URL answers 404/)).toBeInTheDocument();
  });

  it("stays as it was after a failure, with a toast", async () => {
    const { user } = setup({
      patch: {
        status: 500,
        problem: problemBody(500, "Database broke"),
        headers: { "X-Request-ID": "req-5" },
      },
    });
    await heading();
    await user.click(enabled());
    await toasted("Database broke", "req-5");
    expect(enabled()).toBeChecked();
  });
});

describe("signature", () => {
  const unsigned = { ...activeEndpoint, has_signature_secret: false, event_id_header: null };

  it("sets a secret", async () => {
    const { user, patches } = setup({ endpoint: unsigned });
    await heading();
    expect(signature().getByText("Not signed")).toBeInTheDocument();
    expect(signature().queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();

    await user.click(signature().getByRole("button", { name: "Set secret" }));
    await user.click(save());
    expect(await dialog().findByText("Enter a secret")).toBeInTheDocument();
    await user.type(dialog().getByLabelText("Secret"), "s3cr3t{Enter}");

    expect(await signature().findByText("Signed")).toBeInTheDocument();
    expect(patches()).toHaveLength(1);
    expect(patches()[0]!.body).toBe('{"signature_secret":"s3cr3t"}');
    await waitFor(() => expect(signature().getByRole("button", { name: "Change" })).toHaveFocus());
  });

  it("changes only the header", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(signature().getByRole("button", { name: "Change" }));
    expect(dialog().getByLabelText("New secret (optional)")).toHaveValue("");
    await user.clear(dialog().getByLabelText("Signature header"));
    await user.type(dialog().getByLabelText("Signature header"), "X-Hub-Signature-256{Enter}");
    expect(await signature().findByText("X-Hub-Signature-256")).toBeInTheDocument();
    expect(patches()[0]!.body).toBe('{"signature_header":"X-Hub-Signature-256"}');
  });

  it("sends nothing when nothing changed", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(signature().getByRole("button", { name: "Change" }));
    await user.click(save());
    noDialog();
    expect(patches()).toHaveLength(0);
  });

  it("shows a header equal to the event id header as an error", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(signature().getByRole("button", { name: "Change" }));
    await user.clear(dialog().getByLabelText("Signature header"));
    await user.type(dialog().getByLabelText("Signature header"), "x-event-id{Enter}");
    expect(await dialog().findByText(/different header/)).toBeInTheDocument();
    expect(patches()).toHaveLength(0);
  });

  it("removes the secret only after confirming", async () => {
    const { user, patches } = setup();
    await heading();
    const remove = () => signature().getByRole("button", { name: "Remove" });
    await user.click(remove());
    await user.click(confirmation().getByRole("button", { name: "Cancel" }));
    expect(patches()).toHaveLength(0);
    await waitFor(() => expect(remove()).toHaveFocus());

    await user.click(remove());
    await user.click(confirmation().getByRole("button", { name: "Remove secret" }));
    expect(await signature().findByText("Not signed")).toBeInTheDocument();
    expect(patches()).toHaveLength(1);
    expect(patches()[0]!.body).toBe('{"signature_secret":null}');
    await waitFor(() =>
      expect(signature().getByRole("button", { name: "Set secret" })).toHaveFocus(),
    );
  });

  it("puts the API's 422 under its field", async () => {
    const problem = problemBody(422, "Request validation failed.", {
      errors: [{ loc: ["body", "signature_header"], msg: "Bad header", type: "value_error" }],
    });
    const { user } = setup({ patch: { status: 422, problem } });
    await heading();
    await user.click(signature().getByRole("button", { name: "Change" }));
    await user.type(dialog().getByLabelText("Signature header"), "-2{Enter}");
    expect(await dialog().findByText("Bad header")).toBeInTheDocument();
    expect(dialog().getByLabelText("Signature header")).toHaveValue("X-Signature-2");
  });

  it("says saving again is safe without a response", async () => {
    const { user, reads } = setup({ patch: { networkError: true } });
    await heading();
    await user.click(signature().getByRole("button", { name: "Change" }));
    await user.type(dialog().getByLabelText("Signature header"), "-2{Enter}");
    expect(await dialog().findByText(/Saving again is safe/)).toBeInTheDocument();
    await waitFor(() => expect(reads().length).toBeGreaterThan(1));
  });

  it("turns into not found on a 404", async () => {
    let gone = false;
    const { user } = setup({
      get: () =>
        gone
          ? { status: 404, problem: problemBody(404, "Endpoint not found.") }
          : { json: activeEndpoint },
      patch: () => {
        gone = true;
        return { status: 404, problem: problemBody(404, "Endpoint not found.") };
      },
    });
    await heading();
    await user.click(signature().getByRole("button", { name: "Change" }));
    await user.type(dialog().getByLabelText("Signature header"), "-2{Enter}");
    expect(await screen.findByText("Endpoint not found")).toBeInTheDocument();
  });
});

describe("deduplication", () => {
  const field = () => dialog().getByLabelText("Event id header");

  it("turns off and on again", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(dedup().getByRole("button", { name: "Change" }));
    expect(field()).toHaveValue("X-Event-Id");
    await user.clear(field());
    await user.click(save());
    expect(await dedup().findByText("Off")).toBeInTheDocument();
    expect(patches()[0]!.body).toBe('{"event_id_header":null}');
    await waitFor(() => expect(dedup().getByRole("button", { name: "Change" })).toHaveFocus());

    await user.click(dedup().getByRole("button", { name: "Change" }));
    await user.type(field(), "X-Shopify-Webhook-Id{Enter}");
    expect(await dedup().findByText("X-Shopify-Webhook-Id")).toBeInTheDocument();
    expect(patches()[1]!.body).toBe('{"event_id_header":"X-Shopify-Webhook-Id"}');
  });

  it("rejects the signature header", async () => {
    const { user, patches } = setup();
    await heading();
    await user.click(dedup().getByRole("button", { name: "Change" }));
    await user.clear(field());
    await user.type(field(), "x-signature{Enter}");
    expect(await dialog().findByText(/different header/)).toBeInTheDocument();
    expect(patches()).toHaveLength(0);
  });
});

describe("links", () => {
  const listed = (name: string) => links().queryByRole("link", { name });

  it("lists them, marking the disabled one", async () => {
    setup({ linked: [activeDestination.id, disabledDestination.id] });
    await heading();
    expect(await links().findByRole("link", { name: "Billing" })).toHaveAttribute(
      "href",
      `/destinations/${activeDestination.id}`,
    );
    expect(listed("Analytics")).toBeInTheDocument();
    expect(links().getAllByText("Disabled")).toHaveLength(1);
  });

  it("links with the keyboard, offering only what isn't linked", async () => {
    const { user, callsTo, path } = setup({ linked: [] });
    await heading();
    expect(await links().findByText(/stored but not forwarded/)).toBeInTheDocument();
    expect(callsTo(DESTINATIONS)).toHaveLength(0);

    const input = await openCombobox(user);
    expect(await screen.findAllByRole("option")).toHaveLength(2);
    await user.type(input, "bil");
    await user.keyboard("{ArrowDown}");
    expect(input).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Billing" }).id,
    );
    await user.keyboard("{Enter}");

    expect(await links().findByRole("link", { name: "Billing" })).toBeInTheDocument();
    expect(callsTo(`${path}/destinations/${activeDestination.id}`, "PUT")).toHaveLength(1);
    await waitFor(async () => expect(await linkButton()).toHaveFocus());

    await openCombobox(user);
    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent("Analytics");
    expect(options[0]).toHaveTextContent("Disabled");
    await user.keyboard("{Escape}");
    await waitFor(async () => expect(await linkButton()).toHaveFocus());
  });

  it.each([
    ["has no destinations", [], [], "This project has no destinations."],
    [
      "has all linked",
      [activeDestination],
      [activeDestination.id],
      "All destinations are linked already.",
    ],
  ])("says so when the project %s", async (_, destinations, linked, text) => {
    const { user } = setup({ destinations, linked });
    await heading();
    await openCombobox(user);
    expect(await screen.findByText(text, { exact: false })).toBeInTheDocument();
    if (destinations.length === 0) {
      expect(screen.getByRole("link", { name: "See its destinations" })).toHaveAttribute(
        "href",
        `/projects/${paymentsProject.id}?tab=destinations`,
      );
    }
  });

  it("offers Retry when the destinations can't be loaded", async () => {
    let fail = true;
    const { user } = setup({
      linked: [],
      destinationList: () =>
        fail
          ? { status: 404, problem: problemBody(404, "Project not found.") }
          : { json: destinationsPage([activeDestination]) },
    });
    await heading();
    await openCombobox(user);
    expect(await screen.findByText("Project not found.")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("option", { name: "Billing" })).toBeInTheDocument();
  });

  it("says when no destination matches", async () => {
    const { user } = setup({ linked: [] });
    await heading();
    await user.type(await openCombobox(user), "zzz");
    expect(await screen.findByText("No destination matches.")).toBeInTheDocument();
  });

  it("unlinks, and the destination is offered again", async () => {
    const { user } = setup();
    await heading();
    await user.click(await unlinkButton("Billing"));
    await waitFor(() => expect(listed("Billing")).not.toBeInTheDocument());
    await waitFor(async () => expect(await linkButton()).toHaveFocus());
    await openCombobox(user);
    expect(await screen.findByRole("option", { name: "Billing" })).toBeInTheDocument();
  });

  it("sends one DELETE for a double click", async () => {
    const held = heldResponse({ status: 204 });
    const { user, callsTo, path } = setup({ remove: held.handler });
    await heading();
    await user.dblClick(await unlinkButton("Billing"));
    await waitFor(async () => expect(await unlinkButton("Billing")).toBeDisabled());
    expect(callsTo(`${path}/destinations/${activeDestination.id}`, "DELETE")).toHaveLength(1);
    held.release();
  });

  it("reads everything again after a 404", async () => {
    const { user, reads, linkReads, callsTo } = setup({
      linked: [],
      put: { status: 404, problem: problemBody(404, "Destination not found.") },
    });
    await heading();
    await openCombobox(user);
    await user.click(await screen.findByRole("option", { name: "Billing" }));
    await toasted("Destination not found.");
    await waitFor(() => expect(reads()).toHaveLength(2));
    await waitFor(() => expect(linkReads()).toHaveLength(2));
    // The list isn't on screen: it is only marked stale, and read when the combobox opens.
    await openCombobox(user);
    await waitFor(() => expect(callsTo(DESTINATIONS)).toHaveLength(2));
    expect(screen.getByRole("heading", { level: 1, name: "orders" })).toBeInTheDocument();
  });

  it("reads the links again without a response", async () => {
    const { user, linkReads } = setup({ remove: { networkError: true } });
    await heading();
    await user.click(await unlinkButton("Billing"));
    await toasted(/could not be reached/);
    await waitFor(() => expect(linkReads()).toHaveLength(2));
    expect(listed("Billing")).toBeInTheDocument();
  });
});

describe("recent events", () => {
  const event = eventItem(1, "2026-12-10T14:00:00.000000Z");
  const recent = () => card("Recent events");

  it("shows the newest of the endpoint and links to all of them", async () => {
    const { callsTo } = setup({ events: { json: eventsPage([event]) } });
    await heading();
    expect(await recent().findByRole("link", { name: /^Event e0000000,/ })).toHaveAttribute(
      "href",
      `/events/${event.id}`,
    );
    expect(recent().getByText("evt_extra_1")).toBeInTheDocument();
    expect(recent().getByRole("link", { name: "All events →" })).toHaveAttribute(
      "href",
      `/events?endpoint_id=${activeEndpoint.id}`,
    );
    expect(callsTo("/api/v1/events")[0]!.search).toBe(`?endpoint_id=${activeEndpoint.id}&limit=10`);
  });

  it("polls while Live is on, and only the events", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let items: (typeof event)[] = [];
    const { callsTo, reads, linkReads } = setup({
      events: () => ({ json: eventsPage(items) }),
    });
    await heading();
    expect(await recent().findByText(/No events yet/)).toBeInTheDocument();
    items = [event];
    await act(() => vi.advanceTimersByTimeAsync(4500));
    expect(await recent().findByText("evt_extra_1")).toBeInTheDocument();
    expect(reads()).toHaveLength(1);
    expect(linkReads()).toHaveLength(1);

    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    await user.click(screen.getByRole("button", { name: /live/i }));
    const before = callsTo("/api/v1/events").length;
    await act(() => vi.advanceTimersByTimeAsync(9000));
    expect(callsTo("/api/v1/events")).toHaveLength(before);
  });

  it("has one focus stop per event, the link, with no focusable time inside", async () => {
    setup({ events: { json: eventsPage([event, eventItem(2, "2026-12-10T13:00:00.000000Z")]) } });
    await heading();
    const links = await recent().findAllByRole("link", { name: /^Event e0000000,/ });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link.querySelector("[tabindex]")).toBeNull();
    // Two events and "All events": three focus stops in the block.
    expect(recent().getAllByRole("link")).toHaveLength(3);
  });

  it("keeps its error in its own block", async () => {
    setup({ events: { status: 500, problem: problemBody(500, "Events broke") } });
    await heading();
    expect(await recent().findByText("Events broke")).toBeInTheDocument();
    // The block adds no level 1 heading: the endpoint's name is the only one.
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(recent().getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(enabled()).toBeEnabled();
    expect(signature().getByRole("button", { name: "Change" })).toBeEnabled();
  });
});

describe("revoke", () => {
  const open = (user: User) => user.click(screen.getByRole("button", { name: "Revoke" }));
  const input = () => confirmation().getByRole("textbox");
  const confirm = () => confirmation().getByRole("button", { name: "Revoke endpoint" });

  it("asks for the exact name, and starts empty each time", async () => {
    const { user, revokes } = setup();
    await heading();
    await open(user);
    for (const wrong of ["Orders", "order"]) {
      await user.clear(input());
      await user.type(input(), `${wrong}{Enter}`);
      expect(confirm()).toBeDisabled();
    }
    await user.clear(input());
    await user.type(input(), " orders ");
    expect(confirm()).toBeEnabled();
    await user.click(confirmation().getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Revoke" })).toHaveFocus());
    await open(user);
    expect(input()).toHaveValue("");
    expect(revokes()).toHaveLength(0);
  });

  it("revokes once with Enter and turns read-only", async () => {
    const { user, revokes } = setup();
    await heading();
    await open(user);
    await user.type(input(), "orders{Enter}{Enter}");
    expect(await screen.findByText(/This endpoint was revoked/)).toBeInTheDocument();
    expect(screen.getByText("Revoked")).toBeInTheDocument();
    expect(revokes()).toHaveLength(1);
    noDialog();
    noControls();
    await waitFor(async () => expect(await heading()).toHaveFocus());
  });

  it("asks for the token prefix when the name is blank", async () => {
    const { user } = setup({ endpoint: { ...activeEndpoint, name: " " } });
    await screen.findByRole("region", { name: "Ingest URL" });
    await open(user);
    await user.type(input(), activeEndpoint.token_prefix);
    expect(confirm()).toBeEnabled();
  });

  it("says revoking again is safe without a response", async () => {
    const { user, reads } = setup({ revoke: { networkError: true } });
    await heading();
    await open(user);
    await user.type(input(), "orders{Enter}");
    expect(await confirmation().findByText(/Revoking again is safe/)).toBeInTheDocument();
    await waitFor(() => expect(reads()).toHaveLength(2));
    expect(confirm()).toBeEnabled();
  });

  it("shows a revoked endpoint read-only", async () => {
    setup({ endpoint: revokedEndpoint });
    await heading("legacy");
    expect(screen.getByText(/This endpoint was revoked/)).toBeInTheDocument();
    expect(await links().findByRole("link", { name: "Billing" })).toBeInTheDocument();
    expect(signature().getByText("Signed")).toBeInTheDocument();
    expect(card("Recent events").getByRole("link", { name: "All events →" })).toBeInTheDocument();
    noControls();
  });
});

describe("revoked meanwhile", () => {
  async function expectExplained() {
    await toasted(CONFLICT, "req-9");
    expect(await screen.findByText(/This endpoint was revoked/)).toBeInTheDocument();
    noDialog();
    noControls();
  }

  it("from the switch", async () => {
    const app = setup({ patch: conflict });
    await heading();
    app.revokeElsewhere();
    await app.user.click(enabled());
    await expectExplained();
  });

  it("from a dialog, which closes", async () => {
    const app = setup({ patch: conflict });
    await heading();
    await app.user.click(signature().getByRole("button", { name: "Change" }));
    app.revokeElsewhere();
    await app.user.type(dialog().getByLabelText("Signature header"), "-2{Enter}");
    await expectExplained();
  });

  it("from a link", async () => {
    const app = setup({ linked: [], put: conflict });
    await heading();
    await openCombobox(app.user);
    app.revokeElsewhere();
    await app.user.click(await screen.findByRole("option", { name: "Billing" }));
    await expectExplained();
  });

  it("from an unlink", async () => {
    const app = setup({ remove: conflict });
    await heading();
    const unlink = await unlinkButton("Billing");
    app.revokeElsewhere();
    await app.user.click(unlink);
    await expectExplained();
  });
});

describe("other screens", () => {
  it("shows the new status in the project's table and in the events filter", async () => {
    const { user, router } = setup();
    await act(() => router.navigate(`/projects/${paymentsProject.id}`));
    expect(await screen.findByRole("table")).toHaveTextContent("Active");
    await act(() => router.navigate(`/endpoints/${activeEndpoint.id}`));
    await heading();
    await user.click(enabled());
    await waitFor(() => expect(enabled()).not.toBeChecked());

    await act(() => router.navigate(`/projects/${paymentsProject.id}`));
    await waitFor(() => expect(screen.getByRole("table")).toHaveTextContent("Disabled"));
  });

  it("does not ask for the destinations because of a change", async () => {
    const { user, callsTo } = setup();
    await heading();
    await user.click(enabled());
    await waitFor(() => expect(enabled()).not.toBeChecked());
    expect(callsTo(DESTINATIONS)).toHaveLength(0);
  });

  it("completes the guide's link step", async () => {
    const { user, router } = setup({ linked: [] });
    const events = `/projects/${paymentsProject.id}?tab=events`;
    await act(() => router.navigate(events));
    // Four reads come before the guide knows its next step: more than the default wait.
    const slow = { timeout: 5000 };
    await user.click(
      await screen.findByRole("link", { name: "Link a destination to orders" }, slow),
    );
    await openCombobox(user);
    await user.click(await screen.findByRole("option", { name: "Billing" }));
    await links().findByRole("link", { name: "Billing" });

    await act(() => router.navigate(-1));
    expect(await screen.findByText(/sent to an ingest URL/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Setup steps" })).not.toBeInTheDocument();
  });
});

describe("breadcrumb", () => {
  it("shows the project and the endpoint", async () => {
    const { callsTo } = setup();
    await heading();
    expect(await breadcrumb().findByRole("link", { name: "Payments" })).toHaveAttribute(
      "href",
      `/projects/${paymentsProject.id}`,
    );
    expect(breadcrumb().getByText("orders")).toBeInTheDocument();
    expect(callsTo(PROJECT)).toHaveLength(1);
  });

  it("shows the short id until the endpoint is there", async () => {
    const held = heldResponse({ json: disabledEndpoint });
    setup({ endpoint: disabledEndpoint, get: held.handler });
    await screen.findByRole("navigation", { name: "breadcrumb" });
    expect(breadcrumb().getByRole("link", { name: "Projects" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(breadcrumb().getByText(disabledEndpoint.id.slice(0, 8))).toBeInTheDocument();
    held.release();
    await heading(disabledEndpoint.name);
    expect(breadcrumb().getByText(disabledEndpoint.name)).toBeInTheDocument();
  });

  it("does not request a cached project again", async () => {
    const { router, callsTo } = setup();
    await act(() => router.navigate(`/projects/${paymentsProject.id}`));
    await screen.findByRole("table");
    const before = callsTo(PROJECT).length;
    await act(() => router.navigate(`/endpoints/${activeEndpoint.id}`));
    await heading();
    expect(breadcrumb().getByRole("link", { name: "Payments" })).toBeInTheDocument();
    expect(callsTo(PROJECT)).toHaveLength(before);
  });
});
