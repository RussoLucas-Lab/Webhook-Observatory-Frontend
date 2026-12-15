import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { components } from "@/api/schema";
import { DESTINATIONS, list, PROJECT, project } from "@/test/delivery";
import { stubFetch } from "@/test/fetch";
import {
  activeDestination,
  deliveriesPage,
  deliveryItem,
  disabledDestination,
  eventDetailSample,
  statsOverview,
} from "@/test/fixtures";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
import "./DeliveriesPage";

// A small limit, so the screen reaches it in a few polls.
vi.mock("@/features/live/live-list", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/live/live-list")>()),
  LIVE_ROW_LIMIT: 3,
}));

type Delivery = components["schemas"]["DeliveryRead"];

const at = (minute: number) => `2026-12-10T15:${String(minute).padStart(2, "0")}:00.000000Z`;
const row = (n: number, overrides: Partial<Delivery> = {}) =>
  deliveryItem(n, at(n), { event_id: eventDetailSample.id, ...overrides });
const openButtons = () => screen.queryAllByRole("button", { name: /^Open delivery to/ });
const rows = (length: number) => waitFor(() => expect(openButtons()).toHaveLength(length));
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => seedSession());
afterEach(() => vi.useRealTimers());

describe("limit of rows added by Live", () => {
  it("stops adding rows and offers Show latest, which starts again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
    let items: Delivery[] = [row(1)];
    stubFetch({
      "GET /health": { json: { status: "ok" } },
      "GET /api/v1/projects": list([project]),
      [`GET /api/v1/projects/${PROJECT}/endpoints`]: list([]),
      [DESTINATIONS]: list([activeDestination, disabledDestination]),
      [`GET /api/v1/endpoints/${eventDetailSample.endpoint_id}/destinations`]: list([]),
      "GET /api/v1/stats/overview": { json: statsOverview },
      "GET /api/v1/deliveries": () => ({ json: deliveriesPage(items) }),
    });
    renderApp({ route: "/deliveries" });
    await rows(1);

    items = [row(4), row(3), row(2), row(1)];
    await advance(4000);
    await screen.findByText("Live added 3 new deliveries. Show the latest to continue.");
    await rows(4);

    items = [row(5), ...items];
    await advance(4000);
    expect(openButtons()).toHaveLength(4);

    await user.click(screen.getByRole("button", { name: "Show latest" }));
    await rows(5);
    expect(screen.queryByRole("button", { name: "Show latest" })).not.toBeInTheDocument();
  });
});
