import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubFetch } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { clearTestSession, seedSession } from "@/test/session";

const EVENT_ID = "8f3a2c1d-0000-4000-8000-000000000000";

const api = {
  "GET /health": { json: { status: "ok" } },
  "GET /api/v1/events": { json: { items: [], next_cursor: null } },
  "GET /api/v1/deliveries": { json: { items: [], next_cursor: null } },
  "GET /api/v1/projects": { json: { items: [], next_cursor: null } },
  "GET /api/v1/stats/overview": { status: 500 },
  [`GET /api/v1/events/${EVENT_ID}`]: { status: 404, problem: { status: 404, title: "Not Found" } },
};

const main = () => screen.getByRole("main");

describe("document title", () => {
  beforeEach(() => {
    stubFetch(api);
    seedSession();
  });

  it("names a list, a detail by its short id, and an unknown address", async () => {
    const { router } = renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    expect(document.title).toBe("Events · Webhook Observatory");

    await act(() => router.navigate(`/events/${EVENT_ID}`));
    await waitFor(() => expect(document.title).toBe("8f3a2c1d · Events · Webhook Observatory"));

    await act(() => router.navigate("/nope"));
    await waitFor(() => expect(document.title).toBe("Page not found · Webhook Observatory"));
  });

  it("is the name of a project once it is cached", async () => {
    const id = "11111111-0000-4000-8000-000000000001";
    stubFetch({
      ...api,
      [`GET /api/v1/projects/${id}`]: {
        json: { id, name: "Billing", created_at: "2026-12-01T10:00:00Z" },
      },
    });
    renderApp({ route: `/projects/${id}` });
    await waitFor(() => expect(document.title).toBe("Billing · Webhook Observatory"));
  });

  it("names Connect", async () => {
    stubFetch(api);
    clearTestSession();
    renderApp({ route: "/connect" });
    await screen.findByRole("heading", { name: "Webhook Observatory" });
    expect(document.title).toBe("Connect · Webhook Observatory");
  });
});

describe("focus on navigation", () => {
  beforeEach(() => {
    stubFetch(api);
    seedSession();
  });

  it("doesn't move the focus on the first load", async () => {
    renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    expect(main()).not.toHaveFocus();
  });

  it("moves the focus to main, labelled with the screen's name, after following a link", async () => {
    const user = userEvent.setup();
    renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });

    await user.click(screen.getByRole("link", { name: "Deliveries" }));
    await screen.findByRole("heading", { name: "Deliveries" });
    await waitFor(() => expect(main()).toHaveFocus());
    expect(main()).toHaveAccessibleName("Deliveries");
  });

  it("doesn't move it when only the query changes", async () => {
    const { router } = renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    await act(() => router.navigate("/events?status=failed"));
    expect(main()).not.toHaveFocus();
  });

  it("leaves it alone when a dialog has it", async () => {
    const { router } = renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const button = document.createElement("button");
    dialog.append(button);
    document.body.append(dialog);
    button.focus();

    await act(() => router.navigate("/deliveries"));
    await screen.findByRole("heading", { name: "Deliveries" });
    expect(button).toHaveFocus();
    dialog.remove();
  });
});

describe("scroll on navigation", () => {
  const scrollTo = vi.fn();
  const original = HTMLElement.prototype.scrollTo;
  beforeEach(() => {
    stubFetch(api);
    seedSession();
    scrollTo.mockReset();
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value: function (this: HTMLElement, options: ScrollToOptions) {
        this.scrollTop = options.top ?? 0;
        scrollTo(options.top);
      },
    });
  });
  afterEach(() => {
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value: original,
    });
  });

  it("starts a new screen at the top, and restores the position on Back", async () => {
    const { router } = renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    expect(scrollTo).not.toHaveBeenCalled();

    main().scrollTop = 420;
    act(() => {
      main().dispatchEvent(new Event("scroll"));
    });

    await act(() => router.navigate("/deliveries"));
    await screen.findByRole("heading", { name: "Deliveries" });
    expect(scrollTo).toHaveBeenLastCalledWith(0);

    await act(() => router.navigate(-1));
    await screen.findByRole("heading", { name: "Events" });
    await waitFor(() => expect(scrollTo).toHaveBeenLastCalledWith(420));
  });

  it("doesn't touch it when only the query changes", async () => {
    const { router } = renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    await act(() => router.navigate("/events?status=failed"));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe("skip link", () => {
  it("is the first Tab stop, and moves the focus to main", async () => {
    stubFetch(api);
    seedSession();
    const user = userEvent.setup();
    renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });

    await user.tab();
    const link = screen.getByRole("link", { name: "Skip to content" });
    expect(link).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(main()).toHaveFocus();
  });
});

describe("Live toggle", () => {
  it('keeps the name "Live" while its text changes', async () => {
    stubFetch(api);
    seedSession();
    renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });
    const toggle = screen.getByRole("button", { name: "Live" });
    await waitFor(() => expect(toggle).toHaveTextContent(/updated/));
  });
});

describe("narrow sidebar", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("closes after choosing a screen", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("max-width"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }));
    stubFetch(api);
    seedSession();
    const user = userEvent.setup();
    const { router } = renderApp({ route: "/events" });
    await screen.findByRole("heading", { name: "Events" });

    await user.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    const sheet = await screen.findByRole("dialog");
    await user.click(within(sheet).getByRole("link", { name: "Deliveries" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/deliveries");
  });
});
