import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import {
  destinationsPage,
  endpointsPage,
  paymentsProject,
  projectsPage,
  sampleProjects,
  shopProject,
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
import "./ProjectDetailPage";
import "./ProjectsPage";

const DETAIL = `/api/v1/projects/${paymentsProject.id}`;

interface Routes {
  list?: StubHandler;
  create?: StubHandler;
}

function setup({
  list = { json: projectsPage(sampleProjects) },
  create = { status: 201, json: paymentsProject },
}: Routes = {}) {
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/projects": list,
    "POST /api/v1/projects": create,
    [`GET ${DETAIL}`]: { json: paymentsProject },
    [`GET ${DETAIL}/endpoints`]: { json: endpointsPage([]) },
    [`GET ${DETAIL}/destinations`]: { json: destinationsPage([]) },
  });
  const app = renderApp({ route: "/projects" });
  const listCalls = () =>
    stub.calls.filter((call) => call.method === "GET" && call.path === "/api/v1/projects");
  const posts = () => stub.calls.filter((call) => call.method === "POST");
  return { ...app, listCalls, posts, user: userEvent.setup() };
}

const rows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
const newButton = () => screen.getByRole("button", { name: "New project" });

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "New project" }));
  return within(await screen.findByRole("dialog"));
}

beforeEach(() => seedSession());

describe("list", () => {
  it("shows the sample projects", async () => {
    setup();
    await screen.findByRole("table");
    expect(rows()).toHaveLength(2);
    expect(within(rows()[0]!).getByText("Provider webhooks")).toBeInTheDocument();
    expect(within(rows()[1]!).getByText("—")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("loads the next page with the cursor", async () => {
    const list = (call: StubCall) =>
      call.search.includes("cursor=c2")
        ? { json: projectsPage([shopProject]) }
        : { json: projectsPage([paymentsProject], "c2") };
    const { user, listCalls } = setup({ list });
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(listCalls().some((call) => call.search.includes("cursor=c2"))).toBe(true);
  });

  it("keeps the rows when the next page fails", async () => {
    const list = (call: StubCall) =>
      call.search.includes("cursor=c2")
        ? { status: 500, problem: problemBody(500, "Next page broke") }
        : { json: projectsPage([paymentsProject], "c2") };
    const { user } = setup({ list });
    await user.click(await screen.findByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Next page broke")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(rows()).toHaveLength(1);
  });

  it("shows the error with the request id and retries", async () => {
    let fail = true;
    const list = () =>
      fail
        ? {
            status: 500,
            problem: problemBody(500, "Database broke"),
            headers: { "X-Request-ID": "req-1" },
          }
        : { json: projectsPage(sampleProjects) };
    const { user } = setup({ list });
    expect(await screen.findByText("Database broke")).toBeInTheDocument();
    expect(screen.getByText("req-1")).toBeInTheDocument();
    expect(newButton()).toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("guides a new instance", async () => {
    const { user } = setup({ list: { json: projectsPage([]) } });
    expect(await screen.findByText("No projects yet")).toBeInTheDocument();
    const steps = within(screen.getByRole("list", { name: "Setup steps" })).getAllByRole(
      "listitem",
    );
    expect(steps).toHaveLength(4);
    expect(steps[0]).toHaveAttribute("aria-current", "step");
    expect(steps[0]).toHaveTextContent("(To do)");

    const create = screen.getByRole("button", { name: "Create project" });
    await user.click(create);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(create).toHaveFocus());
  });

  it("opens a project with the keyboard", async () => {
    const { user, router } = setup();
    const link = await screen.findByRole("link", { name: "Payments" });
    for (let i = 0; i < 30 && document.activeElement !== link; i++) await user.tab();
    expect(link).toHaveFocus();
    await user.keyboard("{Enter}");
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/projects/${paymentsProject.id}`),
    );
  });
});

describe("new project", () => {
  it("creates and opens the project", async () => {
    const { user, router, posts } = setup();
    const dialog = await openDialog(user);
    expect(dialog.getByLabelText("Name")).toHaveFocus();
    await user.keyboard("  Payments {Enter}");

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/projects/${paymentsProject.id}`),
    );
    expect(await screen.findByRole("heading", { name: "Payments" })).toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    expect(posts()[0]!.body).toBe('{"name":"Payments","description":null}');
  });

  it("validates before sending", async () => {
    const { user, posts } = setup();
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText("Name"), "   {Enter}");
    expect(await dialog.findByText("Enter a name")).toBeInTheDocument();
    expect(dialog.getByLabelText("Name")).toHaveAccessibleDescription("Enter a name");
    expect(posts()).toHaveLength(0);
  });

  it("sends one request for a double click and can't be closed meanwhile", async () => {
    const create = heldResponse({ status: 201, json: paymentsProject });
    const { user, posts } = setup({ create: create.handler });
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText("Name"), "Payments");
    await user.dblClick(dialog.getByRole("button", { name: "Create" }));

    expect(await dialog.findByRole("button", { name: "Creating…" })).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(dialog.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    create.release();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(posts()).toHaveLength(1);
  });

  it("puts a 422 under its field", async () => {
    const problem = problemBody(422, "Request validation failed.", {
      errors: [{ loc: ["body", "name"], msg: "Name is taken", type: "value_error" }],
    });
    const { user } = setup({ create: { status: 422, problem } });
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText("Name"), "Payments{Enter}");
    expect(await dialog.findByText("Name is taken")).toBeInTheDocument();
    expect(dialog.getByLabelText("Name")).toHaveFocus();
    expect(dialog.getByLabelText("Name")).toHaveValue("Payments");
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText("Request validation failed.")).not.toBeInTheDocument();
  });

  it("shows a 422 without a field in a banner", async () => {
    const problem = problemBody(422, "Request validation failed.", {
      errors: [{ loc: ["body", "other"], msg: "Something else", type: "value_error" }],
    });
    const { user } = setup({ create: { status: 422, problem } });
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText("Name"), "Payments{Enter}");
    const banner = within(await dialog.findByRole("alert"));
    expect(banner.getByText("Request validation failed.")).toBeInTheDocument();
    expect(banner.getByText("Something else")).toBeInTheDocument();
  });

  it("shows a server error with the request id", async () => {
    const { user } = setup({
      create: {
        status: 500,
        problem: problemBody(500, "Insert failed"),
        headers: { "X-Request-ID": "req-9" },
      },
    });
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText("Name"), "Payments{Enter}");
    const banner = within(await dialog.findByRole("alert"));
    expect(banner.getByText("Insert failed")).toBeInTheDocument();
    expect(banner.getByText("req-9")).toBeInTheDocument();
    expect(screen.getAllByText("Insert failed")).toHaveLength(1);
  });

  it("warns and reloads the list when there is no response", async () => {
    const { user, listCalls } = setup({ create: { networkError: true } });
    const dialog = await openDialog(user);
    const before = listCalls().length;
    await user.type(dialog.getByLabelText("Name"), "Payments{Enter}");
    expect(await dialog.findByText(/may or may not have been created/)).toBeInTheDocument();
    expect(dialog.getByLabelText("Name")).toHaveValue("Payments");
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(before));
  });

  it("ignores outside clicks, and discards the text on Cancel", async () => {
    const { user, posts } = setup();
    let dialog = await openDialog(user);
    await user.type(dialog.getByLabelText("Name"), "Draft");
    await user.click(document.querySelector('[data-slot="dialog-overlay"]')!);
    expect(dialog.getByLabelText("Name")).toHaveValue("Draft");

    await user.click(dialog.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(newButton()).toHaveFocus());
    dialog = await openDialog(user);
    expect(dialog.getByLabelText("Name")).toHaveValue("");
    expect(dialog.getByLabelText("Description (optional)")).toHaveValue("");
    expect(posts()).toHaveLength(0);
  });
});
