import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  activeEndpoint,
  createdEndpoint,
  CREATED_TOKEN,
  destinationsPage,
  endpointsPage,
  eventsPage,
  paymentsProject,
  projectsPage,
} from "@/test/fixtures";
import { heldResponse, problemBody, stubFetch, type StubHandler } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
// Preloads the lazy route chunks so the first tests do not time out on the import.
import "@/features/connect/ConnectPage";
import "@/features/events/EventsPage";
import "@/features/projects/ProjectDetailPage";
import "@/features/projects/ProjectsPage";

const ID = paymentsProject.id;
const PROJECT = `/api/v1/projects/${ID}`;
const SECRET = "s3cr3t-value";
/** The created endpoint as every other response shows it: without the token. */
const listed = { ...activeEndpoint, has_signature_secret: false };

interface Options {
  tab?: string;
  create?: StubHandler;
}

async function setup({ tab = "", create }: Options = {}) {
  let created = false;
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": { json: projectsPage([paymentsProject]) },
    [`GET ${PROJECT}`]: { json: paymentsProject },
    [`GET ${PROJECT}/endpoints`]: () => ({ json: endpointsPage(created ? [listed] : []) }),
    [`GET ${PROJECT}/destinations`]: { json: destinationsPage([]) },
    "GET /api/v1/events": { json: eventsPage([]) },
    [`POST ${PROJECT}/endpoints`]:
      create ??
      (() => {
        created = true;
        return { status: 201, json: createdEndpoint };
      }),
  });
  const app = renderApp({ route: "/projects" });
  await act(() => app.router.navigate(`/projects/${ID}${tab}`));
  const user = userEvent.setup();
  const posts = () => stub.calls.filter((call) => call.method === "POST");
  const listReads = () =>
    stub.calls.filter((call) => call.method === "GET" && call.path === `${PROJECT}/endpoints`);
  return { ...app, user, posts, listReads };
}

type User = ReturnType<typeof userEvent.setup>;

const form = () => screen.getByRole("dialog", { name: "New endpoint" });
const issued = () => screen.queryByRole("alertdialog", { name: "Copy your ingest URL" });
const field = (label: string) => within(form()).getByLabelText(label);
const submit = () => within(form()).getByRole("button", { name: /^Creat/ });
const done = () => screen.getByRole("button", { name: "I've copied it" });
const tabButton = () => screen.findByRole("button", { name: "New endpoint" });

async function open(user: User) {
  await user.click(await tabButton());
  await waitFor(() => expect(field("Name")).toHaveFocus());
}

async function createOne(user: User) {
  await open(user);
  await user.type(field("Name"), "orders{Enter}");
  await screen.findByRole("alertdialog", { name: "Copy your ingest URL" });
}

/** Both caches, web storage and the address, as text. */
function everywhere(client: QueryClient, location: unknown): string {
  return JSON.stringify([
    client
      .getQueryCache()
      .getAll()
      .map((query) => query.state),
    client
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state),
    { ...localStorage },
    { ...sessionStorage },
    location,
  ]);
}

function unloadPrevented(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

beforeEach(() => seedSession());

describe("the form", () => {
  it("sends the fields, with null for the empty ones", async () => {
    const { user, posts } = await setup();
    await open(user);
    expect(field("Signature header")).toHaveValue("X-Signature");
    await user.type(field("Name"), " orders ");
    await user.type(field("Event id header (optional)"), "X-Event-Id");
    await user.click(submit());

    await screen.findByRole("alertdialog", { name: "Copy your ingest URL" });
    expect(posts()).toHaveLength(1);
    expect(posts()[0]!.body).toBe(
      '{"name":"orders","signature_secret":null,"signature_header":"X-Signature","event_id_header":"X-Event-Id"}',
    );
  });

  it("sends one request for a double click and can't be closed meanwhile", async () => {
    const held = heldResponse({ status: 201, json: createdEndpoint });
    const { user, posts } = await setup({ create: held.handler });
    await open(user);
    await user.type(field("Name"), "orders");
    await user.dblClick(submit());

    await waitFor(() => expect(submit()).toBeDisabled());
    expect(within(form()).getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(within(form()).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(form()).toBeInTheDocument();
    expect(posts()).toHaveLength(1);

    held.release();
    await screen.findByRole("alertdialog", { name: "Copy your ingest URL" });
  });

  it("does not send equal headers", async () => {
    const { user, posts } = await setup();
    await open(user);
    await user.type(field("Name"), "orders");
    await user.type(field("Event id header (optional)"), "x-signature{Enter}");
    expect(await screen.findByText(/different header than the signature/)).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it("puts a 422 under its field", async () => {
    const problem = problemBody(422, "Request validation failed.", {
      errors: [{ loc: ["body", "event_id_header"], msg: "Stored redacted", type: "value_error" }],
    });
    const { user } = await setup({ create: { status: 422, problem } });
    await open(user);
    await user.type(field("Name"), "orders");
    await user.type(field("Event id header (optional)"), "Authorization{Enter}");

    expect(await screen.findByText("Stored redacted")).toBeInTheDocument();
    await waitFor(() => expect(field("Event id header (optional)")).toHaveFocus());
    expect(field("Name")).toHaveValue("orders");
    expect(field("Event id header (optional)")).toHaveAccessibleDescription(/Stored redacted/);
  });

  it.each([
    ["a 422 without a field", 422, "Body too odd."],
    ["a 404", 404, "Project not found."],
    ["a 500", 500, "Database broke."],
  ])("shows %s in a banner with the request id", async (_, status, detail) => {
    const { user } = await setup({
      create: {
        status,
        problem: problemBody(status, detail),
        headers: { "X-Request-ID": "req-7" },
      },
    });
    await open(user);
    await user.type(field("Name"), "orders{Enter}");
    const alert = await within(form()).findByRole("alert");
    expect(alert).toHaveTextContent(detail);
    expect(alert).toHaveTextContent("req-7");
    expect(issued()).not.toBeInTheDocument();
  });

  it.each([
    ["no response", { networkError: true }],
    ["a cut-off 201", { status: 201, text: '{"id":' }],
  ])("warns that the endpoint may exist after %s", async (_, response) => {
    const { user, listReads } = await setup({ create: response });
    await open(user);
    const before = listReads().length;
    await user.type(field("Name"), "orders{Enter}");

    expect(await screen.findByText(/URL can't be recovered/)).toBeInTheDocument();
    expect(issued()).not.toBeInTheDocument();
    await waitFor(() => expect(listReads().length).toBeGreaterThan(before));
  });

  it("forgets everything typed when dismissed", async () => {
    const { user, posts } = await setup();
    await open(user);
    await user.type(field("Name"), "orders");
    await user.type(field("Signature secret (optional)"), SECRET);
    expect(field("Signature secret (optional)")).toHaveAttribute("type", "password");
    await user.click(within(form()).getByRole("button", { name: "Show" }));
    expect(field("Signature secret (optional)")).toHaveAttribute("type", "text");
    await user.click(within(form()).getByRole("button", { name: "Cancel" }));
    await waitFor(async () => expect(await tabButton()).toHaveFocus());

    await open(user);
    expect(field("Name")).toHaveValue("");
    expect(field("Signature secret (optional)")).toHaveValue("");
    expect(posts()).toHaveLength(0);
  });
});

describe("the one-time dialog", () => {
  it("can't be dismissed, and then Back works again", async () => {
    const { user, router, posts } = await setup();
    await open(user);
    await user.type(field("Name"), "orders{Enter}");
    await screen.findByRole("alertdialog", { name: "Copy your ingest URL" });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Copy ingest URL" })).toHaveFocus(),
    );

    await user.keyboard("{Enter}");
    await user.keyboard("{Escape}");
    await user.click(document.querySelector('[data-slot="alert-dialog-overlay"]')!);
    await act(() => router.navigate(-1));
    expect(issued()).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/projects/${ID}`);
    expect(screen.getByLabelText("Ingest URL")).toHaveValue(createdEndpoint.ingest_url);
    expect(unloadPrevented()).toBe(true);

    await user.click(done());
    expect(issued()).not.toBeInTheDocument();
    expect(unloadPrevented()).toBe(false);
    expect(posts()).toHaveLength(1);
    await act(() => router.navigate(-1));
    await waitFor(() => expect(router.state.location.pathname).toBe("/projects"));
  });

  it("copies the URL, the token and the example", async () => {
    const { user } = await setup();
    await createOne(user);
    for (const [name, value] of [
      ["Copy ingest URL", createdEndpoint.ingest_url],
      ["Copy token", CREATED_TOKEN],
    ]) {
      await user.click(screen.getByRole("button", { name }));
      expect(await navigator.clipboard.readText()).toBe(value);
    }
    await user.click(screen.getByRole("button", { name: "Copy curl example" }));
    const example = await navigator.clipboard.readText();
    expect(example).toContain(`curl -X POST '${createdEndpoint.ingest_url}'`);
    expect(example).not.toContain("openssl");
  });

  it("asks to copy by hand when copying fails", async () => {
    const { user } = await setup();
    await createOne(user);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("insecure origin"));
    await user.click(screen.getByRole("button", { name: "Copy ingest URL" }));
    expect(await screen.findByText(/copy it by hand/)).toBeInTheDocument();
    expect(done()).toBeEnabled();
  });

  it("signs the example without showing the secret", async () => {
    const { user } = await setup({
      create: {
        status: 201,
        json: {
          ...createdEndpoint,
          has_signature_secret: true,
          signature_header: "X-Hub-Signature-256",
        },
      },
    });
    await open(user);
    await user.type(field("Name"), "orders");
    await user.type(field("Signature secret (optional)"), `${SECRET}{Enter}`);
    const dialog = await screen.findByRole("alertdialog", { name: "Copy your ingest URL" });
    expect(dialog).toHaveTextContent("X-Hub-Signature-256: sha256=");
    expect(dialog).not.toHaveTextContent(SECRET);
  });

  it("keeps the token out of every cache, storage and address", async () => {
    const { user, queryClient, router } = await setup();
    await createOne(user);
    expect(everywhere(queryClient, router.state.location)).not.toContain(CREATED_TOKEN);

    await user.click(done());
    expect(everywhere(queryClient, router.state.location)).not.toContain(CREATED_TOKEN);
    expect(document.body.innerHTML).not.toContain(CREATED_TOKEN);
  });

  it.each([
    ["the Endpoints tab", ""],
    ["the Events tab", "?tab=events"],
  ])("survives the guide of %s giving way", async (_, tab) => {
    const { user } = await setup({ tab });
    await user.click(await screen.findByRole("button", { name: "Create endpoint" }));
    await user.type(field("Name"), "orders{Enter}");

    await screen.findByRole("alertdialog", { name: "Copy your ingest URL" });
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Create endpoint" })).not.toBeInTheDocument(),
    );
    await user.click(done());

    const selected = screen.getByRole("tab", { name: tab ? "Events" : "Endpoints" });
    expect(selected).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(selected).toHaveFocus());
    if (tab) {
      // The endpoint step is done: the destination one is current now.
      const steps = within(screen.getByRole("list", { name: "Setup steps" })).getAllByRole(
        "listitem",
      );
      expect(steps[1]).toHaveTextContent("(Done)");
      expect(steps[2]).toHaveAttribute("aria-current", "step");
    } else {
      expect(await screen.findByRole("link", { name: "orders" })).toBeInTheDocument();
    }
  });

  it("returns the focus to the button that opened the form", async () => {
    const { user } = await setup();
    await createOne(user);
    await user.click(done());
    await waitFor(async () => expect(await tabButton()).toHaveFocus());
  });

  it("offers the new endpoint in the filter of Events, without waiting", async () => {
    const { user, router } = await setup();
    // The index is cached before the endpoint exists.
    await act(() => router.navigate("/events"));
    await screen.findByRole("button", { name: "Filter" });
    await act(() => router.navigate(`/projects/${ID}`));
    await createOne(user);
    await user.click(done());

    await act(() => router.navigate("/events"));
    await user.click(await screen.findByRole("button", { name: "Filter" }));
    await user.click(await screen.findByRole("menuitem", { name: "Endpoint" }));
    // jsdom lacks what Radix Select needs: open it with the keyboard and stub the scrolling.
    Element.prototype.scrollIntoView = () => {};
    act(() => screen.getByRole("combobox", { name: "Endpoint" }).focus());
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("option", { name: /orders/ })).toBeInTheDocument();
  });

  it("goes to Connect when the key is rejected", async () => {
    const { user, router } = await setup({
      create: { status: 401, problem: problemBody(401, "Invalid admin key.") },
    });
    await open(user);
    await user.type(field("Name"), "orders{Enter}");
    await waitFor(() => expect(router.state.location.pathname).toBe("/connect"));
  });
});
