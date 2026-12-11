import { isApiError } from "@/api/errors";
import type { components } from "@/api/schema";

type EventDetail = components["schemas"]["EventDetail"];

export const EVENT_POLL_MS = 2000;

const OPEN = new Set(["pending", "processing", "retry_scheduled"]);

/**
 * Looks at the deliveries, not at `overall_status`: a `failed` event can have an open
 * replay.
 */
export function hasOpenDeliveries(event: Pick<EventDetail, "deliveries">): boolean {
  return event.deliveries.some((delivery) => OPEN.has(delivery.status));
}

export function shouldPoll(
  data: Pick<EventDetail, "deliveries"> | undefined,
  error: unknown,
  live: boolean,
): boolean {
  if (!live || !data) return false;
  if (isApiError(error) && error.status === 404) return false;
  return hasOpenDeliveries(data);
}
