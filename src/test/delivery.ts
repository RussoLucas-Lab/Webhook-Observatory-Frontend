/** Shared setup of the delivery detail screen tests. */
import {
  activeDestination,
  deadLetterDelivery,
  disabledDestination,
  eventDetailSample,
  sampleAttempts,
} from "./fixtures";
import { problemBody, stubFetch, type StubHandler } from "./fetch";
import { renderApp } from "./render";
import type { components } from "@/api/schema";

type Delivery = components["schemas"]["DeliveryRead"];

export const PROJECT = activeDestination.project_id;
export const project = {
  id: PROJECT,
  name: "Payments",
  description: null,
  created_at: "2026-12-09T10:00:00Z",
  updated_at: "2026-12-09T10:00:00Z",
};
export const list = (items: unknown[]) => ({ json: { items, next_cursor: null } });
export const failure = (status: number, detail: string, requestId?: string) => ({
  status,
  problem: problemBody(status, detail),
  headers: requestId ? { "X-Request-ID": requestId } : undefined,
});

export const keys = (id: string) => ({
  detail: `GET /api/v1/deliveries/${id}`,
  attempts: `GET /api/v1/deliveries/${id}/attempts`,
  cancel: `POST /api/v1/deliveries/${id}/cancel`,
});
export const DESTINATIONS = `GET /api/v1/projects/${PROJECT}/destinations`;
export const EVENT = `GET /api/v1/events/${eventDetailSample.id}`;

interface Setup {
  delivery?: Delivery;
  /** Overrides the delivery handler. */
  detail?: StubHandler;
  attempts?: StubHandler;
  destinations?: StubHandler;
  routes?: Record<string, StubHandler>;
  route?: string;
}

export function setupDelivery({
  delivery = deadLetterDelivery,
  detail = { json: delivery },
  attempts = { json: { items: sampleAttempts } },
  destinations = list([activeDestination, disabledDestination]),
  routes = {},
  route = `/deliveries/${delivery.id}`,
}: Setup = {}) {
  const key = keys(delivery.id);
  const stub = stubFetch({
    "GET /health": { json: { status: "ok" } },
    "GET /api/v1/events": list([]),
    "GET /api/v1/projects": list([project]),
    [`GET /api/v1/projects/${PROJECT}/endpoints`]: list([]),
    [DESTINATIONS]: destinations,
    [key.detail]: detail,
    [key.attempts]: attempts,
    ...routes,
  });
  const app = renderApp({ route });
  const count = (name: string) => stub.calls.filter((c) => `${c.method} ${c.path}` === name).length;
  return { ...app, ...stub, count, key };
}
