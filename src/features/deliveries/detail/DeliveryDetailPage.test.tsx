import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getSession } from "@/features/session/session-store";
import { DESTINATIONS, failure, list, setupDelivery } from "@/test/delivery";
import {
  activeDestination,
  cancelledDelivery,
  deadLetterDelivery,
  disabledDestination,
  inProgressAttempt,
  pausedDelivery,
  processingDelivery,
  retryScheduledDelivery,
  successAttempt,
  successfulReplayDelivery,
} from "@/test/fixtures";
import { seedSession } from "@/test/session";
// Preloads the lazy route chunk so the first test does not time out on the import.
import "./DeliveryDetailPage";

const ID = deadLetterDelivery.id;
const NOW = Date.parse("2026-12-10T14:24:53.500Z");
const meta = (label: string) => screen.getByText(label, { selector: "dt" }).parentElement!;
const loaded = (id = ID) => screen.findByRole("heading", { name: `Delivery ${id}` });
const pending = { ...retryScheduledDelivery, status: "pending" as const };
const cancel = () => screen.queryByRole("button", { name: "Cancel" });

beforeEach(() => seedSession());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("header and metadata", () => {
  it("renders the §12 dead letter with its links", async () => {
    setupDelivery();
    await loaded();
    expect(screen.getByRole("button", { name: "Copy id d1000001" })).toBeInTheDocument();
    expect(screen.getByText("Dead letter", { selector: "[data-slot=badge]" })).toBeInTheDocument();
    expect(screen.queryByText("replay")).not.toBeInTheDocument();
    expect(
      await within(meta("Destination")).findByRole("link", { name: "Billing" }),
    ).toHaveAttribute("href", `/destinations/${activeDestination.id}`);
    expect(within(meta("Event")).getByRole("link", { name: "a80f3c21" })).toHaveAttribute(
      "href",
      `/events/${deadLetterDelivery.event_id}`,
    );
    expect(meta("Attempts")).toHaveTextContent("5 / 5");
    expect(meta("Last error")).toHaveTextContent("http_500");
    expect(within(meta("Created")).getByText(/ago$|^in /)).toBeInTheDocument();
    expect(within(meta("Completed")).getByText(/ago$|^in /)).toBeInTheDocument();
    expect(await screen.findAllByRole("listitem")).not.toHaveLength(0);
  });

  it("falls back to the short id for an unresolved destination, and tags a replay", async () => {
    setupDelivery({ delivery: successfulReplayDelivery, destinations: list([]) });
    await loaded(successfulReplayDelivery.id);
    expect(within(meta("Destination")).getByRole("link", { name: "b3f1c7a2" })).toBeInTheDocument();
    expect(screen.getByText("replay")).toBeInTheDocument();
    expect(screen.getByText("Succeeded")).toBeInTheDocument();
  });
});

describe("banner and footer", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW }));

  it("counts down a scheduled retry", async () => {
    setupDelivery({ delivery: retryScheduledDelivery });
    await loaded(retryScheduledDelivery.id);
    expect(screen.getByText("Retry scheduled", { selector: "p" })).toBeInTheDocument();
    expect(screen.getAllByRole("timer")[0]).toHaveTextContent(/^in 1[5-8]s$/);
    expect(screen.getByText(/attempt 3 of 5/)).toHaveTextContent("Next retry");
    expect(screen.queryByText(/backoff/i)).not.toBeInTheDocument();
    expect(cancel()).toBeInTheDocument();
  });

  it("says that a pending delivery waits for a worker", async () => {
    setupDelivery({ delivery: { ...pending, next_attempt_at: "2026-12-10T14:00:00Z" } });
    await loaded(pending.id);
    expect(screen.getByText("Waiting for a worker", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent(/^due$/);
    expect(cancel()).toBeInTheDocument();
  });

  it.each([
    ["pending", pausedDelivery],
    ["retry_scheduled", { ...retryScheduledDelivery, destination_id: disabledDestination.id }],
  ])("shows a paused %s delivery without a countdown", async (_name, delivery) => {
    setupDelivery({ delivery });
    await loaded(delivery.id);
    expect(await screen.findByText("Paused — destination disabled")).toBeInTheDocument();
    expect(screen.getByText(/The destination is disabled/)).toBeInTheDocument();
    expect(screen.getByText(/attempts used/)).toHaveTextContent("Paused");
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    expect(cancel()).toBeInTheDocument();
  });

  it.each([
    [deadLetterDelivery, "Every allowed attempt failed.", "No more attempts."],
    [
      { ...deadLetterDelivery, dead_letter_reason: "cosmic_rays" },
      "cosmic_rays",
      "No more attempts.",
    ],
    [processingDelivery, null, "Attempt 1 of 5 in progress"],
    [successfulReplayDelivery, null, "Delivered on attempt 1 of 5"],
    [cancelledDelivery, null, "Cancelled after 0 of 3 attempts."],
  ])("%#: shows the banner and footer of a finished or busy delivery", async (d, banner, foot) => {
    setupDelivery({ delivery: d });
    await loaded(d.id);
    expect(screen.getByText(new RegExp(foot))).toBeInTheDocument();
    if (banner) expect(screen.getByRole("alert")).toHaveTextContent(banner);
    else expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(cancel()).not.toBeInTheDocument();
  });

  it("turns paused after the fresh destinations request", async () => {
    let calls = 0;
    const app = setupDelivery({
      delivery: pending,
      destinations: () =>
        list([{ ...activeDestination, status: ++calls === 1 ? "active" : "disabled" }]),
      // The index is warm before the delivery screen opens.
      route: "/events",
    });
    await waitFor(() => expect(app.count(DESTINATIONS)).toBe(1));
    await act(() => vi.advanceTimersByTimeAsync(50));
    await act(() => app.router.navigate(`/deliveries/${pending.id}`));
    expect(await screen.findByText("Paused — destination disabled")).toBeInTheDocument();
    expect(app.count(DESTINATIONS)).toBe(2);
  });
});

describe("states", () => {
  const gone = failure(404, "Delivery not found.");
  const notFound = () => screen.findByText("Delivery not found");

  it("shows the retention state for a 404", async () => {
    const app = setupDelivery({ detail: gone });
    expect(await notFound()).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Delivery not found" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/removed by retention/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Deliveries" })).toBeInTheDocument();
    expect(app.count(app.key.attempts)).toBe(0);
  });

  it("switches to the retention state when a poll answers 404, and stops", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const app = setupDelivery({
      delivery: retryScheduledDelivery,
      detail: () => (++call === 1 ? { json: retryScheduledDelivery } : gone),
    });
    await loaded(retryScheduledDelivery.id);
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(await notFound()).toBeInTheDocument();
    const after = app.count(app.key.detail);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(app.count(app.key.detail)).toBe(after);
  });

  it("treats a 404 from the attempts the same way", async () => {
    setupDelivery({ attempts: gone });
    expect(await notFound()).toBeInTheDocument();
  });

  it("shows a server error with the request id, and Retry", async () => {
    const user = userEvent.setup();
    let call = 0;
    setupDelivery({
      detail: () => (++call <= 3 ? failure(500, "Boom.", "req-9") : { json: deadLetterDelivery }),
    });
    expect(await screen.findByText("Could not load delivery")).toBeInTheDocument();
    expect(screen.getByText("req-9")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await loaded()).toBeInTheDocument();
  });

  it("says the API could not be reached, with the global banner", async () => {
    setupDelivery({ detail: { networkError: true } });
    expect(await screen.findByText("Could not load delivery")).toBeInTheDocument();
    expect(screen.queryByText(/Request id/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/could not be reached|unreachable/i).length).toBeGreaterThan(1);
  });

  it("keeps the data when a poll fails", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const app = setupDelivery({
      delivery: retryScheduledDelivery,
      detail: () => (++call === 1 ? { json: retryScheduledDelivery } : failure(500, "Boom.")),
    });
    await loaded(retryScheduledDelivery.id);
    await act(() => vi.advanceTimersByTimeAsync(2500));
    expect(app.count(app.key.detail)).toBeGreaterThan(1);
    expect(screen.getByRole("heading", { name: /^Delivery d1000003/ })).toBeInTheDocument();
  });

  it("goes to Connect on a 401", async () => {
    const app = setupDelivery({ detail: failure(401, "Invalid API key.") });
    await waitFor(() => expect(app.router.state.location.pathname).toBe("/connect"));
    expect(getSession()).toBeNull();
  });

  it("sends no request for an invalid id", async () => {
    const app = setupDelivery({ route: "/deliveries/not-a-uuid" });
    expect(await screen.findByText("That is not a valid delivery id.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Deliveries" })).toHaveAttribute(
      "href",
      "/deliveries",
    );
    expect(app.calls.filter((c) => c.path.includes("/deliveries/"))).toHaveLength(0);
  });

  it("keeps the header and actions when the attempts fail", async () => {
    const user = userEvent.setup();
    const app = setupDelivery({ attempts: failure(500, "Boom.", "req-3") });
    expect(await screen.findByText("Could not load attempts")).toBeInTheDocument();
    expect(screen.getByText("req-3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replay event" })).toBeEnabled();
    const before = app.count(app.key.detail);
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(app.count(app.key.attempts)).toBeGreaterThan(3));
    expect(app.count(app.key.detail)).toBe(before);
  });

  it("polls to a terminal status and shows the final attempt", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let call = 0;
    const done = {
      ...processingDelivery,
      status: "succeeded" as const,
      updated_at: "2026-12-10T14:30:01Z",
      completed_at: "2026-12-10T14:30:01Z",
    };
    const app = setupDelivery({
      delivery: processingDelivery,
      detail: () => ({ json: ++call === 1 ? processingDelivery : done }),
      attempts: () => ({ json: { items: [call === 1 ? inProgressAttempt : successAttempt] } }),
    });
    expect(await screen.findByText("In progress")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(2100));
    expect(await screen.findByText("Success")).toBeInTheDocument();
    const after = [app.count(app.key.detail), app.count(app.key.attempts)];
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect([app.count(app.key.detail), app.count(app.key.attempts)]).toEqual(after);
  });
});
