import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { request } from "@/api/client";
import { getSession } from "@/features/session/session-store";
import { problemBody, stubFetch } from "@/test/fetch";
import { deadLetterDelivery } from "@/test/fixtures";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";

const health = {
  "GET /health": { json: { status: "ok" } },
  // The Events screen and its name index load behind most routes.
  "GET /api/v1/events": { json: { items: [], next_cursor: null } },
  "GET /api/v1/projects": { json: { items: [], next_cursor: null } },
};

describe("routing and session guard", () => {
  it("shows Connect at / without a session", async () => {
    stubFetch(health);
    renderApp({ route: "/" });
    expect(await screen.findByRole("heading", { name: "Webhook Observatory" })).toBeInTheDocument();
  });

  it("returns to the deep link after connecting", async () => {
    const id = deadLetterDelivery.id;
    stubFetch({
      ...health,
      "GET /api/v1/access": { json: { access: "admin" } },
      [`GET /api/v1/deliveries/${id}`]: { json: deadLetterDelivery },
      [`GET /api/v1/deliveries/${id}/attempts`]: { json: { items: [] } },
    });
    const user = userEvent.setup();
    const { router } = renderApp({ route: `/deliveries/${id}` });

    await screen.findByRole("heading", { name: "Webhook Observatory" });
    expect(router.state.location.pathname).toBe("/connect");
    await user.type(screen.getByLabelText("Admin API key"), "secret");
    await user.click(screen.getByRole("button", { name: "Connect" }));

    expect(await screen.findByRole("heading", { name: `Delivery ${id}` })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/deliveries/${id}`);
    expect(getSession()?.apiKey).toBe("secret");
  });

  it("redirects /connect to /events when connected", async () => {
    stubFetch(health);
    seedSession();
    const { router } = renderApp({ route: "/connect" });
    expect(await screen.findByRole("heading", { name: "Events" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/events");
  });

  it("redirects / to /events", async () => {
    stubFetch(health);
    seedSession();
    const { router } = renderApp({ route: "/" });
    expect(await screen.findByRole("heading", { name: "Events" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/events");
  });

  it("renders a 404 view inside the shell for unknown paths", async () => {
    stubFetch(health);
    seedSession();
    renderApp({ route: "/nope" });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Events" })).toHaveAttribute("href", "/events");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });

  it("lands on Connect with the rejection banner after a 401 during a query", async () => {
    stubFetch({
      ...health,
      "GET /api/v1/projects": { status: 401, problem: problemBody(401, "Invalid key") },
    });
    seedSession();
    const { queryClient, router } = renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });

    await queryClient
      .fetchQuery({ queryKey: ["x"], queryFn: () => request("GET", "/api/v1/projects") })
      .catch(() => {});

    await waitFor(() => expect(router.state.location.pathname).toBe("/connect"));
    expect(await screen.findByText(/Session key rejected/)).toBeInTheDocument();
    expect(getSession()).toBeNull();
  });
});
