import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  activeDestination,
  activeEndpoint,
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
const SECRET = "Bearer s3cr3t-value";

interface Options {
  tab?: string;
  create?: StubHandler;
}

async function setup({ tab = "?tab=destinations", create }: Options = {}) {
  let created = false;
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": { json: projectsPage([paymentsProject]) },
    [`GET ${PROJECT}`]: { json: paymentsProject },
    [`GET ${PROJECT}/endpoints`]: { json: endpointsPage([activeEndpoint]) },
    [`GET ${PROJECT}/destinations`]: () => ({
      json: destinationsPage(created ? [activeDestination] : []),
    }),
    [`GET /api/v1/endpoints/${activeEndpoint.id}/destinations`]: { json: destinationsPage([]) },
    "GET /api/v1/events": { json: eventsPage([]) },
    [`POST ${PROJECT}/destinations`]:
      create ??
      (() => {
        created = true;
        return { status: 201, json: activeDestination };
      }),
  });
  const app = renderApp({ route: "/projects" });
  await act(() => app.router.navigate(`/projects/${ID}${tab}`));
  const user = userEvent.setup();
  const posts = () => stub.calls.filter((call) => call.method === "POST");
  const listReads = () =>
    stub.calls.filter((call) => call.method === "GET" && call.path === `${PROJECT}/destinations`);
  return { ...app, user, posts, listReads };
}

type User = ReturnType<typeof userEvent.setup>;

const form = () => screen.getByRole("dialog", { name: "New destination" });
const field = (label: string) => within(form()).getByLabelText(label);
const nameField = () => field("Name");
const urlField = () => field("URL");
const headerName = () => field("Auth header name (optional)");
const headerValue = () => field("Auth header value (optional)");
const submit = () => within(form()).getByRole("button", { name: /^(Create|Checking DNS…)$/ });
const tabButton = () => screen.findByRole("button", { name: "New destination" });

async function open(user: User) {
  await user.click(await tabButton());
  await waitFor(() => expect(nameField()).toHaveFocus());
}

async function fill(user: User, name = "Billing") {
  await user.type(nameField(), name);
  await user.type(urlField(), activeDestination.url);
}

let succeeded = vi.spyOn(toast, "success");

beforeEach(() => {
  seedSession();
  // The toaster isn't part of the routes: what is asked of it is checked instead.
  succeeded = vi.spyOn(toast, "success").mockReturnValue("t");
});
afterEach(() => vi.restoreAllMocks());

describe("the form", () => {
  it("sends the fields, with a null header when there is none", async () => {
    const { user, posts } = await setup();
    await open(user);
    expect(field("Timeout (ms)")).toHaveValue("10000");
    expect(field("Max attempts")).toHaveValue("5");
    await fill(user, " Billing ");
    await user.click(submit());

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts()).toHaveLength(1);
    expect(posts()[0]!.body).toBe(
      '{"name":"Billing","url":"https://hooks.example.com/billing","timeout_ms":10000,"max_attempts":5,"auth_header":null}',
    );
  });

  it("sends the auth header, hidden as it is typed", async () => {
    const { user, posts } = await setup();
    await open(user);
    await fill(user);
    await user.type(headerName(), "Authorization");
    expect(headerValue()).toHaveAttribute("type", "password");
    expect(headerValue()).toHaveAttribute("autocomplete", "new-password");
    await user.type(headerValue(), SECRET);
    await user.click(within(form()).getByRole("button", { name: "Show" }));
    expect(headerValue()).toHaveAttribute("type", "text");
    await user.click(submit());

    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(JSON.parse(posts()[0]!.body!)).toMatchObject({
      auth_header: { name: "Authorization", value: SECRET },
    });
  });

  it("sends nothing while a field is invalid", async () => {
    const { user, posts } = await setup();
    await open(user);
    await fill(user);
    await user.clear(field("Timeout (ms)"));
    await user.type(field("Timeout (ms)"), "1e4");
    await user.type(headerName(), "Authorization{Enter}");

    expect(await screen.findByText(/whole number from 1000 to 30000/)).toBeInTheDocument();
    expect(headerValue()).toHaveAccessibleDescription(/Enter a value/);
    expect(posts()).toHaveLength(0);
  });

  it("sends one request for a double click and can't be closed meanwhile", async () => {
    const held = heldResponse({ status: 201, json: activeDestination });
    const { user, posts } = await setup({ create: held.handler });
    await open(user);
    await fill(user);
    await user.dblClick(submit());

    await waitFor(() => expect(submit()).toHaveTextContent("Checking DNS…"));
    expect(submit()).toBeDisabled();
    expect(within(form()).getByRole("status")).toHaveTextContent("about 3 s");
    expect(within(form()).getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(within(form()).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(form()).toBeInTheDocument();
    expect(posts()).toHaveLength(1);

    held.release();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it.each([
    ["url", () => urlField(), "host could not be resolved"],
    ["name", () => headerName(), "Header name is reserved"],
    ["value", () => headerValue(), "Value has a control character"],
  ])("puts a 422 under its field (%s)", async (key, input, message) => {
    const loc = key === "url" ? ["body", "url"] : ["body", "auth_header", key];
    const problem = problemBody(422, "Request validation failed.", {
      errors: [{ loc, msg: message, type: "value_error" }],
    });
    const { user } = await setup({ create: { status: 422, problem } });
    await open(user);
    await fill(user);
    await user.type(headerName(), "Host");
    await user.type(headerValue(), "x{Enter}");

    expect(await screen.findByText(message)).toBeInTheDocument();
    await waitFor(() => expect(input()).toHaveFocus());
    expect(input()).toHaveAccessibleDescription(new RegExp(message));
    expect(nameField()).toHaveValue("Billing");
  });

  it.each([
    ["a 422 without a field", 422, "Body too odd."],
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
    await fill(user);
    await user.click(submit());
    const alert = await within(form()).findByRole("alert");
    expect(alert).toHaveTextContent(detail);
    expect(alert).toHaveTextContent("req-7");
  });

  it("warns that the destination may exist after no response", async () => {
    const { user, listReads } = await setup({ create: { networkError: true } });
    await open(user);
    const before = listReads().length;
    await fill(user);
    await user.click(submit());

    expect(await screen.findByText(/may have been created/)).toBeInTheDocument();
    await waitFor(() => expect(listReads().length).toBeGreaterThan(before));
  });

  it("forgets everything typed when dismissed", async () => {
    const { user, posts } = await setup();
    await open(user);
    await fill(user);
    await user.type(headerValue(), SECRET);
    await user.keyboard("{Escape}");
    await waitFor(async () => expect(await tabButton()).toHaveFocus());

    await open(user);
    expect(nameField()).toHaveValue("");
    expect(headerValue()).toHaveValue("");
    expect(field("Timeout (ms)")).toHaveValue("10000");
    expect(posts()).toHaveLength(0);
  });
});

describe("in the project's screen", () => {
  it.each(["", "?tab=events"])("has no button outside its tab (%s)", async (tab) => {
    await setup({ tab });
    await screen.findByRole("tab", { name: "Destinations" });
    expect(screen.queryByRole("button", { name: "New destination" })).not.toBeInTheDocument();
  });

  it("toasts, shows the table and returns the focus to the button", async () => {
    const { user } = await setup();
    await open(user);
    await fill(user);
    await user.click(submit());

    expect(await screen.findByRole("table")).toHaveTextContent("Billing");
    expect(succeeded).toHaveBeenCalledWith("Destination created", {
      description: "Link it to an endpoint so that it receives events.",
    });
    await waitFor(async () => expect(await tabButton()).toHaveFocus());
  });

  it("focuses the tab when the guide that opened the form is gone", async () => {
    const { user } = await setup();
    await user.click(await screen.findByRole("button", { name: "Create destination" }));
    await waitFor(() => expect(nameField()).toHaveFocus());
    await fill(user);
    await user.click(submit());

    expect(await screen.findByRole("table")).toHaveTextContent("Billing");
    await waitFor(() => expect(screen.getByRole("tab", { name: "Destinations" })).toHaveFocus());
  });

  it("goes to Connect after a 401", async () => {
    const { user, router } = await setup({
      create: { status: 401, problem: problemBody(401, "Invalid key.") },
    });
    await open(user);
    await fill(user);
    await user.click(submit());
    await waitFor(() => expect(router.state.location.pathname).toBe("/connect"));
  });
});
