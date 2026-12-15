import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { markUnreachable } from "@/api/connectivity";
import { getSession } from "@/features/session/session-store";
import {
  heldResponse,
  problemBody,
  stubFetch,
  type StubHandler,
  type StubResponse,
} from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";

const EVENT_ID = "8f3a2c1d-0000-4000-8000-000000000000";
const accepted: StubResponse = { status: 202, json: { event_id: EVENT_ID, scenario: "recovers" } };
const empty = { json: { items: [], next_cursor: null } };

beforeEach(() => {
  vi.stubEnv("VITE_API_BASE_URL", "http://api.test");
  vi.stubEnv("VITE_DEMO_API_KEY", "public-key");
  seedSession({ access: "read_only" });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function setup(post: StubHandler = accepted, health: StubHandler = { json: { status: "ok" } }) {
  const stub = stubFetch({
    "GET /health": health,
    "GET /api/v1/events": empty,
    "GET /api/v1/projects": empty,
    "GET /api/v1/deliveries": empty,
    [`GET /api/v1/events/${EVENT_ID}`]: { status: 404, problem: problemBody(404, "Not found") },
    "POST /demo/webhooks": post,
  });
  const app = renderApp({ route: "/events" });
  const posts = () => stub.calls.filter((c) => c.method === "POST");
  return { ...app, posts, user: userEvent.setup() };
}

const menuButton = () => screen.findByRole("button", { name: "Send demo webhook" });

async function choose(user: ReturnType<typeof userEvent.setup>, item: RegExp) {
  await user.click(await menuButton());
  await user.click(await screen.findByRole("menuitem", { name: item }));
}

describe("DemoMenu", () => {
  it.each([
    [/Delivered at once/, "success"],
    [/Fails, then recovers/, "recovers"],
    [/Ends as dead letter/, "dead_letter"],
  ])("sends %s and opens the event", async (item, scenario) => {
    const { user, posts, router } = setup();
    await choose(user, item);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/events/${EVENT_ID}`));
    expect(JSON.parse(posts()[0]!.body!)).toEqual({ scenario });
    expect(posts()[0]!.headers.get("Authorization")).toBeNull();
  });

  it("runs one request at a time", async () => {
    const held = heldResponse(accepted);
    const { user, posts } = setup(held.handler);
    await choose(user, /Delivered at once/);
    const button = await menuButton();
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "true"));
    await user.click(button);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(posts()).toHaveLength(1);
    held.release();
    await waitFor(() => expect(button).toHaveAttribute("aria-disabled", "false"));
  });

  it("turns Live on before opening the event", async () => {
    const { user, router } = setup();
    const live = await screen.findByRole("button", { name: "Live" });
    await user.click(live);
    expect(live).toHaveAttribute("aria-pressed", "false");
    await choose(user, /Fails, then recovers/);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/events/${EVENT_ID}`));
    expect(live).toHaveAttribute("aria-pressed", "true");
  });

  it.each([
    [{ "Retry-After": "40" }, "Too many demo webhooks. Try again in 40 s."],
    [{ "Retry-After": "1350" }, "Too many demo webhooks. Try again in 23 min."],
    [{}, "Rate limit exceeded."],
  ])("explains a 429 with %o", async (headers, message) => {
    const error = vi.spyOn(toast, "error");
    const { user, router } = setup({
      status: 429,
      problem: problemBody(429, "Rate limit exceeded."),
      headers: headers as Record<string, string>,
    });
    await choose(user, /Delivered at once/);
    await waitFor(() => expect(error).toHaveBeenCalledWith(message));
    expect(router.state.location.pathname).toBe("/events");
  });

  it("shows the API's detail on a 503", async () => {
    const error = vi.spyOn(toast, "error");
    const { user } = setup({ status: 503, problem: problemBody(503, "Demo data is missing.") });
    await choose(user, /Delivered at once/);
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("Demo data is missing.", expect.anything()),
    );
  });

  it("is shown to the admin", async () => {
    seedSession({ access: "admin" });
    setup();
    expect(await menuButton()).toBeInTheDocument();
    expect(getSession()?.access).toBe("admin");
  });

  it("is not shown on another instance", async () => {
    seedSession({ baseUrl: "http://other.test" });
    setup();
    await screen.findByRole("banner");
    expect(screen.queryByRole("button", { name: "Send demo webhook" })).not.toBeInTheDocument();
  });

  it("is not shown in a normal build", async () => {
    vi.stubEnv("VITE_DEMO_API_KEY", "");
    setup();
    await screen.findByRole("banner");
    expect(screen.queryByRole("button", { name: "Send demo webhook" })).not.toBeInTheDocument();
  });
});

describe("sleeping demo server", () => {
  it("says that it is waking up, and never 'API unreachable'", async () => {
    setup(accepted, { networkError: true });
    const header = await screen.findByRole("banner");
    markUnreachable();
    expect(await screen.findByText("The demo server is waking up")).toBeInTheDocument();
    expect(await within(header).findByText("Waking up")).toBeInTheDocument();
    expect(screen.queryByText("API unreachable")).not.toBeInTheDocument();
  });
});
