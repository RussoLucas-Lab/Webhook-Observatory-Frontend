import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast, type ExternalToast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVENT, failure, list, setupDelivery } from "@/test/delivery";
import {
  activeDestination,
  deadLetterDelivery,
  disabledDestination,
  eventDetailSample,
  successfulReplayDelivery,
} from "@/test/fixtures";
import type { StubHandler } from "@/test/fetch";
import { seedSession } from "@/test/session";
import "./DeliveryDetailPage";

const ENDPOINT = eventDetailSample.endpoint_id;
const REPLAY = `POST /api/v1/events/${eventDetailSample.id}/replay`;
const slack = {
  ...activeDestination,
  id: "5b0c1d2e-3f40-4a51-8b62-73c84d95e0a1",
  name: "Slack",
};
const created = {
  ...successfulReplayDelivery,
  id: "d1000007-0000-4000-8000-000000000007",
  status: "pending" as const,
  completed_at: null,
};

beforeEach(() => seedSession());
afterEach(() => vi.restoreAllMocks());

interface Options {
  event?: StubHandler;
  replay?: StubHandler;
  detail?: StubHandler;
  destinations?: unknown[];
}

function setup({
  event = { json: eventDetailSample },
  replay = { status: 201, json: created },
  detail,
  destinations = [activeDestination, disabledDestination, slack],
}: Options = {}) {
  const user = userEvent.setup();
  const app = setupDelivery({
    detail,
    destinations: list(destinations),
    routes: {
      [EVENT]: event,
      [REPLAY]: replay,
      [`GET /api/v1/endpoints/${ENDPOINT}/destinations`]: list([slack]),
      [`GET /api/v1/deliveries/${created.id}`]: { json: created },
      [`GET /api/v1/deliveries/${created.id}/attempts`]: { json: { items: [] } },
    },
  });
  const click = async () => user.click(await screen.findByRole("button", { name: "Replay event" }));
  return { ...app, user, click };
}

const dialog = () => screen.findByRole("dialog", { name: "Replay event a80f3c21" });
const submit = async () => within(await dialog()).getByRole("button", { name: "Replay" });

describe("replay from a delivery", () => {
  it("loads the event only on click", async () => {
    const app = setup();
    await screen.findByRole("button", { name: "Replay event" });
    expect(app.count(EVENT)).toBe(0);
    await app.click();
    await dialog();
    expect(app.count(EVENT)).toBe(1);
  });

  it("uses a cached event without a request", async () => {
    const app = setup();
    app.queryClient.setQueryData(["events", "detail", eventDetailSample.id], eventDetailSample);
    await app.click();
    await dialog();
    expect(app.count(EVENT)).toBe(0);
  });

  it("preselects this delivery's destination", async () => {
    const app = setup();
    await app.click();
    expect(await within(await dialog()).findByRole("radio", { name: /Billing/ })).toBeChecked();
    await waitFor(async () => expect(await submit()).toBeEnabled());
  });

  it("preselects nothing when that destination is disabled", async () => {
    const app = setup({
      destinations: [{ ...activeDestination, status: "disabled" }, slack],
    });
    await app.click();
    const radios = await within(await dialog()).findAllByRole("radio");
    for (const radio of radios) expect(radio).not.toBeChecked();
    expect(await submit()).toBeDisabled();
  });

  it("offers View delivery in the success toast", async () => {
    const success = vi.spyOn(toast, "success");
    const app = setup();
    await app.click();
    await waitFor(async () => expect(await submit()).toBeEnabled());
    await app.user.click(await submit());

    await waitFor(() => expect(success).toHaveBeenCalled());
    const [message, options] = success.mock.calls[0] as [string, ExternalToast];
    expect(message).toBe("Replay queued to Billing · d1000007");
    expect(app.router.state.location.pathname).toBe(`/deliveries/${deadLetterDelivery.id}`);

    const action = options.action as { label: string; onClick: () => void };
    expect(action.label).toBe("View delivery");
    act(() => action.onClick());
    await waitFor(() =>
      expect(app.router.state.location.pathname).toBe(`/deliveries/${created.id}`),
    );
    expect(
      await screen.findByRole("heading", { name: `Delivery ${created.id}` }),
    ).toBeInTheDocument();
  });

  it("shows the delivery's retention state when the event is gone", async () => {
    let gone = false;
    const app = setup({
      event: () => ((gone = true), failure(404, "Event not found.")),
      detail: () => (gone ? failure(404, "gone") : { json: deadLetterDelivery }),
    });
    await app.click();
    expect(await screen.findByText("Delivery not found")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the delivery's retention state when the replay answers 404", async () => {
    let gone = false;
    const app = setup({
      replay: () => ((gone = true), failure(404, "Event not found.")),
      detail: () => (gone ? failure(404, "gone") : { json: deadLetterDelivery }),
    });
    await app.click();
    await waitFor(async () => expect(await submit()).toBeEnabled());
    await app.user.click(await submit());
    expect(await screen.findByText("Delivery not found")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows a toast and no dialog when the event fails to load", async () => {
    const error = vi.spyOn(toast, "error");
    const app = setup({ event: failure(500, "Boom.", "req-5") });
    await app.click();
    await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
    expect(error).toHaveBeenCalledWith("Boom.", { description: expect.anything() });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Replay event" })).toBeEnabled();
  });
});
