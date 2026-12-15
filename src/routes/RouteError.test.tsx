import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubFetch } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";

vi.mock("@/features/events/EventsPage", () => ({
  default: () => {
    throw new Error("Events exploded");
  },
}));
vi.mock("@/features/deliveries/DeliveriesPage", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

const api = {
  "GET /health": { json: { status: "ok" } },
  "GET /api/v1/events": { json: { items: [], next_cursor: null } },
  "GET /api/v1/projects": { json: { items: [], next_cursor: null } },
};

describe("route error screen", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows inside the shell when a screen throws, and leaves on navigation", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetch(api);
    seedSession();
    const user = userEvent.setup();
    renderApp({ route: "/events" });

    expect(
      await screen.findByRole("heading", { name: "This screen couldn't be shown" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Events exploded")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Projects" }));
    expect(await screen.findByRole("heading", { name: "Projects" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "This screen couldn't be shown" }),
    ).not.toBeInTheDocument();
  });

  it("shows inside the shell when the screen's file can't be loaded, and Reload reloads", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    stubFetch(api);
    seedSession();
    const user = userEvent.setup();
    renderApp({ route: "/deliveries" });

    expect(
      await screen.findByRole("heading", { name: "This screen couldn't be shown" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "Go to Events" })).toHaveAttribute("href", "/events");
  });
});
