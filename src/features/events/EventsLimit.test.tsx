import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eventItem, eventsPage, eventSummaries } from "@/test/fixtures";
import { stubFetch } from "@/test/fetch";
import { renderApp } from "@/test/render";
import { seedSession } from "@/test/session";
import "./EventsPage";

// A small limit, so the screen reaches it in a few polls.
vi.mock("@/features/live/live-list", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/live/live-list")>()),
  LIVE_ROW_LIMIT: 3,
}));

const [failed] = eventSummaries;
const at = (n: number) => eventItem(n, `2026-12-11T10:00:${String(n).padStart(2, "0")}.000000Z`);
const rows = () => within(screen.getByRole("table")).getAllByRole("row").slice(1);
const tick = () => act(() => vi.advanceTimersByTimeAsync(4100));

beforeEach(() => seedSession());
afterEach(() => vi.useRealTimers());

describe("limit of rows added by Live", () => {
  it("stops adding rows, keeps updating the shown ones, and Show latest starts again", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    let items = [failed!];
    stubFetch({
      "GET /health": { json: { status: "ok" } },
      "GET /api/v1/projects": { json: { items: [], next_cursor: null } },
      "GET /api/v1/events": () => ({ json: eventsPage(items) }),
    });
    renderApp({ route: "/events" });
    await screen.findByRole("table");

    items = [at(3), at(2), at(1), failed!];
    await tick();
    await screen.findByText("Live added 3 new events. Show the latest to continue.");
    expect(rows()).toHaveLength(4);

    // A later poll adds nothing, but still updates a row.
    const done = {
      ...at(2),
      delivery_summary: { ...at(2).delivery_summary, overall_status: "succeeded" as const },
    };
    items = [at(4), at(3), done, at(1), failed!];
    await tick();
    expect(rows()).toHaveLength(4);
    expect(within(rows()[1]!).getByText("Succeeded")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show latest" }));
    await waitFor(() => expect(rows()).toHaveLength(5));
    expect(screen.queryByRole("button", { name: "Show latest" })).not.toBeInTheDocument();
  });
});
