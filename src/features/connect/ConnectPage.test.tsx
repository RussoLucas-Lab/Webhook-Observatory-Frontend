import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearSession, getSession, saveSession } from "@/features/session/session-store";
import { problemBody, stubFetch } from "@/test/fetch";
import { renderWithProviders } from "@/test/render";
import ConnectPage from "./ConnectPage";

const health = { "GET /health": { json: { status: "ok" } } };
const okProjects = { "GET /api/v1/projects": { json: { items: [], next_cursor: null } } };

afterEach(() => vi.unstubAllEnvs());

async function fillKey(user: ReturnType<typeof userEvent.setup>, key = "secret") {
  await user.type(screen.getByLabelText("Admin API key"), key);
}

describe("ConnectPage", () => {
  it("prefills the base URL from the env var and leaves the key empty", () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://localhost:9000");
    stubFetch(health);
    renderWithProviders(<ConnectPage />);
    expect(screen.getByLabelText("API base URL")).toHaveValue("http://localhost:9000");
    expect(screen.getByLabelText("Admin API key")).toHaveValue("");
  });

  it("prefers the last used base URL", () => {
    saveSession({ baseUrl: "http://last:1234", apiKey: "k" }, false);
    clearSession("disconnected");
    stubFetch(health);
    renderWithProviders(<ConnectPage />);
    expect(screen.getByLabelText("API base URL")).toHaveValue("http://last:1234");
    expect(screen.getByLabelText("Admin API key")).toHaveValue("");
  });

  it("reveals and hides the key", async () => {
    stubFetch(health);
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    const key = screen.getByLabelText("Admin API key");
    expect(key).toHaveAttribute("type", "password");
    const toggle = screen.getByRole("button", { name: "Show" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await user.click(toggle);
    expect(key).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the live health line", async () => {
    stubFetch(health);
    renderWithProviders(<ConnectPage />);
    expect(await screen.findByText(/API healthy/)).toBeInTheDocument();
  });

  it("shows unreachable health", async () => {
    stubFetch({ "GET /health": { networkError: true } });
    renderWithProviders(<ConnectPage />);
    expect(await screen.findByText(/API unreachable/)).toBeInTheDocument();
  });

  it("blocks an invalid URL without sending the validation request", async () => {
    const stub = stubFetch({ ...health, ...okProjects });
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    const url = screen.getByLabelText("API base URL");
    await user.clear(url);
    await user.type(url, "localhost:8000");
    await fillKey(user);
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(await screen.findByText(/Enter an http or https URL/)).toBeInTheDocument();
    expect(stub.calls.some((c) => c.path === "/api/v1/projects")).toBe(false);
  });

  it.each([
    [false, "sessionStorage", "localStorage"],
    [true, "localStorage", "sessionStorage"],
  ] as const)("saves the session (remember=%s)", async (remember, kept, other) => {
    const stub = stubFetch({ ...health, ...okProjects });
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    await fillKey(user, "k-xyz");
    if (remember) await user.click(screen.getByLabelText("Remember on this device"));
    await user.click(screen.getByRole("button", { name: "Connect" }));

    await waitFor(() => expect(getSession()?.apiKey).toBe("k-xyz"));
    const storages = { localStorage, sessionStorage };
    expect(storages[kept].getItem("wo.session")).toContain("k-xyz");
    expect(storages[other].getItem("wo.session")).toBeNull();

    const call = stub.calls.find((c) => c.path === "/api/v1/projects")!;
    expect(call.search).toBe("?limit=1");
    expect(call.headers.get("Authorization")).toBe("Bearer k-xyz");
  });

  it("shows the 401 message, keeps the session empty and focuses the key", async () => {
    stubFetch({
      ...health,
      "GET /api/v1/projects": { status: 401, problem: problemBody(401, "Invalid key") },
    });
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    await fillKey(user, "wrong");
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(
      await screen.findByText("Session key rejected (401). Check the admin API key."),
    ).toBeInTheDocument();
    expect(getSession()).toBeNull();
    await waitFor(() => expect(screen.getByLabelText("Admin API key")).toHaveFocus());
  });

  it("shows the CORS message with the origin on a network error", async () => {
    stubFetch({ ...health, "GET /api/v1/projects": { networkError: true } });
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    await fillKey(user);
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(await screen.findByText("CORS_ORIGINS")).toBeInTheDocument();
    expect(screen.getByText(window.location.origin)).toBeInTheDocument();
    expect(getSession()).toBeNull();
  });

  it("shows detail and request id for other errors", async () => {
    stubFetch({
      ...health,
      "GET /api/v1/projects": {
        status: 500,
        problem: problemBody(500, "Database exploded"),
        headers: { "X-Request-ID": "req-77" },
      },
    });
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    await fillKey(user);
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(await screen.findByText("Database exploded")).toBeInTheDocument();
    expect(screen.getByText("req-77")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy request id" })).toBeInTheDocument();
  });

  it("clears the error when a field is edited", async () => {
    stubFetch({
      ...health,
      "GET /api/v1/projects": { status: 401, problem: problemBody(401, "Invalid key") },
    });
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    await fillKey(user);
    await user.click(screen.getByRole("button", { name: "Connect" }));
    await screen.findByText(/Session key rejected/);
    await user.type(screen.getByLabelText("Admin API key"), "x");
    expect(screen.queryByText(/Session key rejected/)).not.toBeInTheDocument();
  });

  it("sends a single request on a double submit", async () => {
    const stub = stubFetch({
      ...health,
      "GET /api/v1/projects": { json: { items: [], next_cursor: null }, delayMs: 50 },
    });
    const user = userEvent.setup();
    renderWithProviders(<ConnectPage />);
    await user.type(screen.getByLabelText("Admin API key"), "k{Enter}{Enter}");
    await waitFor(() => expect(getSession()).not.toBeNull());
    expect(stub.calls.filter((c) => c.path === "/api/v1/projects")).toHaveLength(1);
  });

  it("shows the rejection banner on arrival after a 401 elsewhere", () => {
    stubFetch(health);
    saveSession({ baseUrl: "http://localhost:8000", apiKey: "old" }, false);
    clearSession("rejected");
    renderWithProviders(<ConnectPage />);
    expect(screen.getByText(/Session key rejected/)).toBeInTheDocument();
  });

  it("does not show the rejection banner after a plain disconnect", () => {
    stubFetch(health);
    saveSession({ baseUrl: "http://localhost:8000", apiKey: "old" }, false);
    clearSession("disconnected");
    renderWithProviders(<ConnectPage />);
    expect(screen.queryByText(/Session key rejected/)).not.toBeInTheDocument();
  });
});
