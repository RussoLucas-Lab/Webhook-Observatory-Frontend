import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { failure, setupDelivery } from "@/test/delivery";
import {
  cancelledDelivery,
  deadLetterDelivery,
  pausedDelivery,
  processingDelivery,
  retryScheduledDelivery,
  successfulReplayDelivery,
} from "@/test/fixtures";
import type { StubHandler, StubResponse } from "@/test/fetch";
import { seedSession } from "@/test/session";
import "./DeliveryDetailPage";

const open = retryScheduledDelivery;
const cancelled = {
  ...cancelledDelivery,
  id: open.id,
  event_id: open.event_id,
  destination_id: open.destination_id,
  attempt_count: 2,
  max_attempts: 5,
};
const claimed = { ...open, status: "processing" as const, updated_at: "2026-12-10T14:25:30Z" };

beforeEach(() => seedSession());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const dialog = () => screen.queryByRole("alertdialog", { name: "Cancel this delivery?" });
const confirmButton = () =>
  within(dialog()!).getByRole("button", { name: /Cancel delivery|Cancelling/ });
const cancelButton = () => screen.queryByRole("button", { name: "Cancel" });
const posts = (app: ReturnType<typeof setupDelivery>) => app.count(app.key.cancel);

/** Renders an open delivery whose `POST` is answered by `cancel`, and opens the dialog. */
async function openDialog(cancel: StubHandler, detail?: StubHandler) {
  const user = userEvent.setup();
  const app = setupDelivery({
    delivery: open,
    detail,
    routes: { [`POST /api/v1/deliveries/${open.id}/cancel`]: cancel },
  });
  await user.click(await screen.findByRole("button", { name: "Cancel" }));
  await screen.findByRole("alertdialog", { name: "Cancel this delivery?" });
  return { ...app, user };
}

describe("availability", () => {
  it.each([
    [open, true],
    [{ ...open, status: "pending" as const }, true],
    [pausedDelivery, true],
    [processingDelivery, false],
    [successfulReplayDelivery, false],
    [deadLetterDelivery, false],
    [cancelledDelivery, false],
  ])("%#: offers Cancel only while waiting", async (delivery, offered) => {
    setupDelivery({ delivery });
    await screen.findByRole("heading", { name: `Delivery ${delivery.id}` });
    expect(cancelButton() !== null).toBe(offered);
  });
});

describe("cancel", () => {
  it("explains the consequence, and Keep sends nothing", async () => {
    const app = await openDialog({ json: cancelled });
    expect(dialog()).toHaveTextContent("never be attempted again");
    expect(await within(dialog()!).findByText("Billing")).toBeInTheDocument();
    const keep = within(dialog()!).getByRole("button", { name: "Keep delivery" });
    expect(keep).toHaveFocus();
    await app.user.click(keep);
    expect(dialog()).not.toBeInTheDocument();
    await waitFor(() => expect(cancelButton()).toHaveFocus());
    expect(posts(app)).toBe(0);
  });

  it("locks the dialog while the request is in flight", async () => {
    let answer!: (response: StubResponse) => void;
    const app = await openDialog(() => new Promise<StubResponse>((done) => (answer = done)));
    await app.user.click(confirmButton());
    await waitFor(() => expect(confirmButton()).toHaveTextContent("Cancelling…"));
    expect(confirmButton()).toBeDisabled();
    expect(within(dialog()!).getByRole("button", { name: "Keep delivery" })).toBeDisabled();
    await app.user.keyboard("{Escape}");
    expect(dialog()).toBeInTheDocument();
    await act(async () => answer({ json: cancelled }));
  });

  it("closes, toasts, shows Cancelled and stops polling on 200", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const success = vi.spyOn(toast, "success");
    let done = false;
    const app = await openDialog(
      () => ((done = true), { json: cancelled }),
      () => ({ json: done ? cancelled : open }),
    );
    await app.user.click(confirmButton());
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(screen.getByText("Cancelled", { selector: "[data-slot=badge]" })).toBeInTheDocument();
    expect(cancelButton()).not.toBeInTheDocument();
    expect(success).toHaveBeenCalledWith("Delivery cancelled");
    await waitFor(() => expect(screen.getByRole("button", { name: "Replay event" })).toHaveFocus());
    expect(posts(app)).toBe(1);

    await act(() => vi.advanceTimersByTimeAsync(3000));
    const after = app.count(app.key.detail);
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(app.count(app.key.detail)).toBe(after);
  });

  it.each([
    ["processing", claimed, true],
    ["retry_scheduled", open, false],
  ])("handles a 409 when the delivery comes back as %s", async (_status, next, disabled) => {
    const error = vi.spyOn(toast, "error");
    let refused = false;
    const app = await openDialog(
      () => ((refused = true), failure(409, "Delivery is processing.", "req-4")),
      () => ({ json: refused ? next : open }),
    );
    const before = app.count(app.key.attempts);
    await app.user.click(confirmButton());

    expect(await within(dialog()!).findByText("Delivery is processing.")).toBeInTheDocument();
    expect(dialog()).toHaveTextContent("req-4");
    await waitFor(() => expect(app.count(app.key.attempts)).toBeGreaterThan(before));
    await waitFor(() => expect(confirmButton().hasAttribute("disabled")).toBe(disabled));
    expect(error).not.toHaveBeenCalled();
  });

  it("disables confirm when a poll finds the delivery claimed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let claim = false;
    await openDialog({ json: cancelled }, () => ({ json: claim ? claimed : open }));
    claim = true;
    await act(() => vi.advanceTimersByTimeAsync(2100));
    await waitFor(() => expect(confirmButton()).toBeDisabled());
    expect(dialog()).toHaveTextContent("now processing and can no longer be cancelled");
  });

  it("says the outcome is unknown on a network error, and allows another try", async () => {
    const error = vi.spyOn(toast, "error");
    let tries = 0;
    const app = await openDialog(() =>
      ++tries === 1 ? { networkError: true } : { json: cancelled },
    );
    await app.user.click(confirmButton());
    expect(await within(dialog()!).findByText(/may or may not have been cancelled/)).toBeVisible();
    expect(error).not.toHaveBeenCalled();
    await app.user.click(confirmButton());
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(posts(app)).toBe(2);
  });

  it("shows a 500 inside the dialog only", async () => {
    const error = vi.spyOn(toast, "error");
    const app = await openDialog(failure(500, "Boom.", "req-6"));
    await app.user.click(confirmButton());
    expect(await within(dialog()!).findByText("Boom.")).toBeInTheDocument();
    expect(dialog()).toHaveTextContent("req-6");
    expect(confirmButton()).toBeEnabled();
    expect(error).not.toHaveBeenCalled();
  });

  it("closes with one toast and shows the retention state on a 404", async () => {
    const error = vi.spyOn(toast, "error");
    let gone = false;
    const app = await openDialog(
      () => ((gone = true), failure(404, "Delivery not found.", "req-8")),
      () => (gone ? failure(404, "Delivery not found.") : { json: open }),
    );
    await app.user.click(confirmButton());
    expect(await screen.findByRole("heading", { name: "Delivery not found" })).toBeInTheDocument();
    expect(dialog()).not.toBeInTheDocument();
    expect(error).toHaveBeenCalledTimes(1);
  });
});
