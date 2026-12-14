import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EVENT, failure, keys, setupDelivery } from "@/test/delivery";
import {
  cancelledDelivery,
  deadLetterDelivery,
  eventDetail,
  eventDetailSample,
  retryScheduledDelivery,
} from "@/test/fixtures";
import type { StubHandler } from "@/test/fetch";
import { seedSession } from "@/test/session";
import "@/features/events/detail/EventDetailPage";
import "./DeliveryDetailPage";

const EVENT_PATH = `/events/${eventDetailSample.id}`;
const DELIVERY = deadLetterDelivery.id;

beforeEach(() => seedSession());
afterEach(() => vi.restoreAllMocks());

interface Options {
  route?: string;
  delivery?: typeof deadLetterDelivery;
  detail?: StubHandler;
  routes?: Record<string, StubHandler>;
}

function setup({
  route = EVENT_PATH,
  delivery = deadLetterDelivery,
  detail,
  routes,
}: Options = {}) {
  const user = userEvent.setup();
  const app = setupDelivery({
    delivery,
    detail,
    route,
    routes: {
      [EVENT]: { json: eventDetail({ deliveries: [delivery] }) },
      ...routes,
    },
  });
  return { ...app, user };
}

const sheet = () => screen.queryByRole("dialog", { name: "Delivery d1000001" });
const findSheet = () => screen.findByRole("dialog", { name: "Delivery d1000001" });
const row = () => screen.findByRole("button", { name: /^Open delivery to/ });
const location = (app: ReturnType<typeof setup>) => app.router.state.location;

async function openFromRow(app: ReturnType<typeof setup>) {
  (await row()).focus();
  await app.user.keyboard("{Enter}");
  return findSheet();
}

describe("delivery sheet", () => {
  it("opens from a row, keeping the path and the tab", async () => {
    const app = setup({ route: `${EVENT_PATH}?tab=headers` });
    const panel = await openFromRow(app);
    expect(location(app).pathname).toBe(EVENT_PATH);
    expect(location(app).search).toBe(`?tab=headers&delivery=${DELIVERY}`);
    expect(await within(panel).findByText("Dead letter", { selector: "p" })).toBeInTheDocument();
    expect(panel.contains(document.activeElement)).toBe(true);
  });

  it("is closed by Back", async () => {
    const app = setup({ route: `${EVENT_PATH}?tab=headers` });
    await openFromRow(app);
    await app.router.navigate(-1);
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(location(app).search).toBe("?tab=headers");
  });

  it("leaves no extra history entry after closing", async () => {
    const app = setup({ route: "/events" });
    await app.router.navigate(EVENT_PATH);
    await openFromRow(app);
    await app.user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(location(app).pathname).toBe(EVENT_PATH);
    await app.router.navigate(-1);
    await waitFor(() => expect(location(app).pathname).toBe("/events"));
  });

  it("opens from a shared link and removes the parameter on close", async () => {
    const app = setup({ route: `${EVENT_PATH}?delivery=${DELIVERY}` });
    await findSheet();
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(location(app).pathname).toBe(EVENT_PATH);
    expect(location(app).search).toBe("");
  });

  it("ignores a value that is not a UUID", async () => {
    const app = setup({ route: `${EVENT_PATH}?delivery=abc` });
    await row();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(app.calls.filter((c) => c.path.includes("/deliveries/"))).toHaveLength(0);
  });

  it("returns the focus to the row", async () => {
    const app = setup();
    await openFromRow(app);
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(async () => expect(await row()).toHaveFocus());
  });

  it("closes only the confirmation on Escape", async () => {
    const app = setup({ delivery: retryScheduledDelivery });
    (await row()).focus();
    await app.user.keyboard("{Enter}");
    const panel = await screen.findByRole("dialog", { name: "Delivery d1000003" });
    await app.user.click(await within(panel).findByRole("button", { name: "Cancel" }));
    await screen.findByRole("alertdialog");
    await app.user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(screen.getByRole("dialog", { name: "Delivery d1000003" })).toBeInTheDocument();
  });

  it("shows a 404 inside the sheet and leaves the event page", async () => {
    const app = setup({
      route: `${EVENT_PATH}?delivery=${DELIVERY}`,
      detail: failure(404, "gone"),
    });
    const panel = await findSheet();
    expect(await within(panel).findByText("Delivery not found")).toBeInTheDocument();
    await app.user.click(within(panel).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(await row()).toBeInTheDocument();
  });

  it("opens the full page", async () => {
    const app = setup();
    const panel = await openFromRow(app);
    await app.user.click(within(panel).getByRole("link", { name: "Open full page" }));
    expect(
      await screen.findByRole("heading", { name: `Delivery ${DELIVERY}` }),
    ).toBeInTheDocument();
    expect(location(app).pathname).toBe(`/deliveries/${DELIVERY}`);
  });

  it("refetches the event under it after a cancel", async () => {
    const delivery = retryScheduledDelivery;
    const cancelled = { ...cancelledDelivery, id: delivery.id, event_id: eventDetailSample.id };
    const open = { ...delivery, event_id: eventDetailSample.id };
    const app = setup({
      delivery: open,
      route: `${EVENT_PATH}?delivery=${delivery.id}`,
      routes: { [keys(delivery.id).cancel]: { json: cancelled } },
    });
    await app.user.click(await screen.findByRole("button", { name: "Cancel" }));
    const before = app.count(EVENT);
    await app.user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Cancel delivery",
      }),
    );
    await waitFor(() => expect(app.count(EVENT)).toBeGreaterThan(before));
  });
});
