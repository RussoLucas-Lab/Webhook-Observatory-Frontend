import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ConnectPage from "@/features/connect/ConnectPage";
import { clearSession, getSession, saveSession } from "@/features/session/session-store";
import { problemBody, stubFetch, type StubHandler, type StubResponse } from "@/test/fetch";
import { renderWithProviders } from "@/test/render";

const ok: StubResponse = { json: { status: "ok" } };
const readOnly: StubResponse = { json: { access: "read_only" } };
const down: StubResponse = { networkError: true };

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("VITE_API_BASE_URL", "http://demo.test");
  vi.stubEnv("VITE_DEMO_API_KEY", "public-key");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const advance = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const tryDemo = () => fireEvent.click(screen.getByRole("button", { name: "Try the live demo" }));
const entryText = () => screen.getAllByRole("status")[0]!;

async function setup(health: StubHandler = ok, access: StubHandler = readOnly) {
  const stub = stubFetch({ "GET /health": health, "GET /api/v1/access": access });
  renderWithProviders(<ConnectPage />);
  await advance();
  const count = (path: string) => stub.calls.filter((c) => c.path === path).length;
  return { stub, healthCalls: () => count("/health"), accessCalls: () => count("/api/v1/access") };
}

/** A `/health` whose answer the test changes while it runs. */
function server(initial: StubResponse) {
  const state = { response: initial };
  return { state, handler: () => state.response };
}

describe("demo entry", () => {
  it("enters with one click, keeping the session out of localStorage", async () => {
    const { stub, healthCalls } = await setup();
    expect(entryText()).toHaveTextContent("No sign-up. Read-only, with generated data.");
    await advance(60_000);
    expect(healthCalls()).toBe(1);

    tryDemo();
    await advance();
    expect(getSession()).toEqual({
      baseUrl: "http://demo.test",
      apiKey: "public-key",
      access: "read_only",
    });
    expect(sessionStorage.getItem("wo.session")).toContain("public-key");
    expect(localStorage.getItem("wo.session")).toBeNull();
    const access = stub.calls.find((c) => c.path === "/api/v1/access")!;
    expect(access.headers.get("Authorization")).toBe("Bearer public-key");
  });

  it("explains a hanging request after 3 s and sends no second one", async () => {
    const { healthCalls } = await setup(() => new Promise<StubResponse>(() => {}));
    expect(entryText()).toHaveTextContent("Checking the demo server…");
    await advance(3000);
    expect(entryText()).toHaveTextContent("Waking it up takes about a minute.");
    await advance(60_000);
    expect(healthCalls()).toBe(1);
  });

  it("goes in by itself when pressed before the server is ready", async () => {
    const health = server(down);
    const { healthCalls, accessCalls } = await setup(health.handler);
    tryDemo();
    const button = screen.getByRole("button", { name: "Starting the demo server…" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    await advance(5000);
    expect(healthCalls()).toBe(2);
    expect(accessCalls()).toBe(0);

    health.state.response = ok;
    await advance(5000);
    expect(getSession()?.access).toBe("read_only");
  });

  it("counts a 503 as not ready", async () => {
    const { healthCalls } = await setup({ status: 503, problem: problemBody(503, "db") });
    await advance(4999);
    expect(healthCalls()).toBe(1);
    await advance(1);
    expect(healthCalls()).toBe(2);
  });

  it("gives up after 3 minutes and starts over on Try again", async () => {
    const health = server(down);
    const { healthCalls } = await setup(health.handler);
    await advance(3 * 60_000);
    expect(entryText()).toHaveTextContent("The demo isn't available right now.");
    expect(screen.getByRole("link", { name: "View the repository" })).toBeInTheDocument();
    const stopped = healthCalls();
    await advance(60_000);
    expect(healthCalls()).toBe(stopped);

    health.state.response = ok;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await advance();
    expect(getSession()?.access).toBe("read_only");
  });

  it.each([
    ["admin", { json: { access: "admin" } }],
    ["rejected", { status: 401, problem: problemBody(401, "Invalid key") }],
  ])("does not let a key in that answers %s", async (_name, response) => {
    const { accessCalls } = await setup(ok, response);
    tryDemo();
    await advance();
    expect(entryText()).toHaveTextContent("The demo isn't available right now.");
    expect(getSession()).toBeNull();
    expect(accessCalls()).toBe(1);
  });
});

describe("Connect in a demo build", () => {
  const toggle = () => screen.getByRole("button", { name: "Connect to your own instance" });

  it("keeps the form and its health line closed until asked", async () => {
    await setup(down);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Admin API key")).not.toBeInTheDocument();
    expect(screen.queryByText(/API unreachable/)).not.toBeInTheDocument();
    expect(screen.getByText("Receive, store and forward webhooks with retries.")).toBeVisible();

    fireEvent.click(toggle());
    await advance(1000);
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Admin API key")).toBeInTheDocument();
    expect(screen.getByText(/API unreachable/)).toBeInTheDocument();
  });

  it("starts open after a rejected session", async () => {
    saveSession({ baseUrl: "http://demo.test", apiKey: "old", access: "read_only" }, false);
    clearSession("rejected");
    await setup();
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Session key rejected/)).toBeInTheDocument();
  });
});
