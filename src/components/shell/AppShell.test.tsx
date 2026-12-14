import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { markReachable, markUnreachable } from "@/api/connectivity";
import { problemBody, stubFetch } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
import { getSession } from "@/features/session/session-store";
import { LiveProvider, useLive } from "@/features/live/live-context";
import { LiveToggle } from "@/features/live/LiveToggle";

const health = {
  "GET /health": { json: { status: "ok" } },
  // The Events screen and its name index load behind most routes.
  "GET /api/v1/events": { json: { items: [], next_cursor: null } },
  "GET /api/v1/deliveries": { json: { items: [], next_cursor: null } },
  "GET /api/v1/stats/overview": { status: 500 },
  "GET /api/v1/projects": { json: { items: [], next_cursor: null } },
};

describe("sidebar", () => {
  it("lists Events, Deliveries, Dashboard, Projects and marks Projects active on /endpoints/:id", async () => {
    stubFetch({
      ...health,
      "GET /api/v1/endpoints/e1000000-0000-4000-8000-000000000001": {
        status: 404,
        problem: problemBody(404, "Endpoint not found."),
      },
    });
    seedSession();
    renderApp({ route: "/endpoints/e1000000-0000-4000-8000-000000000001" });
    const nav = await screen.findByRole("navigation", { name: "Main" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "Events",
      "Deliveries",
      "Dashboard",
      "Projects",
    ]);
    expect(within(nav).getByRole("link", { name: "Projects" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Events" })).not.toHaveAttribute("aria-current");
  });

  it("marks Events active on an event detail route", async () => {
    stubFetch(health);
    seedSession();
    renderApp({ route: "/events/8f3a2c1d-0000-4000-8000-000000000000" });
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Events" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("collapses to an icon rail and keeps accessible names", async () => {
    stubFetch(health);
    seedSession();
    const user = userEvent.setup();
    renderApp({ route: "/events" });
    await screen.findByRole("navigation", { name: "Main" });
    const trigger = screen.getByRole("button", { name: "Toggle sidebar" });
    await user.click(trigger);
    expect(document.querySelector('[data-slot="sidebar"][data-state="collapsed"]')).not.toBeNull();
    const nav = screen.getByRole("navigation", { name: "Main" });
    for (const name of ["Events", "Deliveries", "Dashboard", "Projects"]) {
      expect(within(nav).getByRole("link", { name })).toBeInTheDocument();
    }
  });
});

describe("breadcrumbs", () => {
  it("shows Observatory / Section on list routes", async () => {
    stubFetch(health);
    seedSession();
    renderApp({ route: "/deliveries" });
    const crumbs = await screen.findByRole("navigation", { name: "breadcrumb" });
    expect(crumbs).toHaveTextContent("Observatory");
    expect(within(crumbs).getByText("Deliveries")).toHaveAttribute("aria-current", "page");
  });

  it("shows Section / short id on detail routes with a link back", async () => {
    stubFetch(health);
    seedSession();
    renderApp({ route: "/events/8f3a2c1d-0000-4000-8000-000000000000" });
    const crumbs = await screen.findByRole("navigation", { name: "breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Events" })).toHaveAttribute("href", "/events");
    expect(within(crumbs).getByText("8f3a2c1d")).toHaveClass("font-mono");
  });
});

describe("health indicator", () => {
  it.each([
    ["ok", { json: { status: "ok" } }, "API ok"],
    ["degraded", { status: 503, problem: problemBody(503, "db") }, "Database unavailable"],
    ["unreachable", { networkError: true }, "API unreachable"],
  ])("renders %s", async (_name, response, text) => {
    stubFetch({ ...health, "GET /health": response });
    seedSession();
    renderApp({ route: "/events" });
    const header = await screen.findByRole("banner");
    expect(await within(header).findByText(text)).toBeInTheDocument();
  });

  it("starts as Checking…", async () => {
    stubFetch({ ...health, "GET /health": { json: { status: "ok" }, delayMs: 200 } });
    seedSession();
    renderApp({ route: "/events" });
    const header = await screen.findByRole("banner");
    expect(within(header).getByText("Checking…")).toBeInTheDocument();
  });
});

describe("live toggle", () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LiveProvider>{children}</LiveProvider>
  );

  it("toggles aria-pressed, shows paused and drops the refetch interval", async () => {
    const user = userEvent.setup();
    function Interval() {
      const { refetchInterval } = useLive();
      return <p>interval:{String(refetchInterval)}</p>;
    }
    render(
      <>
        <LiveToggle />
        <Interval />
      </>,
      { wrapper },
    );
    const button = screen.getByRole("button", { name: /Live/ });
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("interval:4000")).toBeInTheDocument();
    await user.click(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveTextContent("paused");
    expect(screen.getByText("interval:false")).toBeInTheDocument();
  });

  afterEach(() => vi.useRealTimers());

  it("shows updated Ns ago from the latest report", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1_800_000_000_000);
    function Reporter() {
      const { reportUpdated } = useLive();
      useEffect(() => reportUpdated(Date.now() - 7000), [reportUpdated]);
      return null;
    }
    render(
      <>
        <Reporter />
        <LiveToggle />
      </>,
      { wrapper },
    );
    expect(screen.getByText("updated 7s ago")).toBeInTheDocument();
  });

  it("shows nothing extra before any view reports", () => {
    render(<LiveToggle />, { wrapper });
    expect(screen.getByRole("button", { name: "Live" })).toBeInTheDocument();
  });

  it("keeps the refetch interval within 3-5 s", () => {
    const { result } = renderHook(() => useLive(), { wrapper });
    expect(result.current.refetchInterval).toBeGreaterThanOrEqual(3000);
    expect(result.current.refetchInterval).toBeLessThanOrEqual(5000);
  });
});

describe("settings menu", () => {
  it("disconnects to Connect without the rejection banner", async () => {
    stubFetch(health);
    seedSession();
    const user = userEvent.setup();
    const { router } = renderApp({ route: "/events" });
    await user.click(await screen.findByRole("button", { name: "Settings" }));
    expect(screen.getByText("http://api.test")).toBeInTheDocument();
    await user.click(await screen.findByRole("menuitem", { name: "Disconnect" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/connect"));
    expect(getSession()).toBeNull();
    expect(screen.queryByText(/Session key rejected/)).not.toBeInTheDocument();
    expect(await screen.findByLabelText("Admin API key")).toHaveValue("");
    expect(screen.getByLabelText("API base URL")).toHaveValue("http://api.test");
  });
});

describe("unreachable banner", () => {
  it("appears and clears with the connectivity flag", async () => {
    stubFetch(health);
    seedSession();
    renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    expect(screen.queryByText("API unreachable", { selector: "p" })).not.toBeInTheDocument();
    act(() => markUnreachable());
    expect(await screen.findByText("API unreachable", { selector: "p" })).toBeInTheDocument();
    act(() => markReachable());
    await waitFor(() =>
      expect(screen.queryByText("API unreachable", { selector: "p" })).not.toBeInTheDocument(),
    );
  });
});
