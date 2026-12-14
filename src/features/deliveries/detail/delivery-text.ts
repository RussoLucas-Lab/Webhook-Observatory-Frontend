import type { components } from "@/api/schema";
import { isPaused } from "@/lib/status";

type Delivery = components["schemas"]["DeliveryRead"];
/** `undefined` while the destination is still being resolved. */
type Destination = { status: string } | undefined;

export type DeliveryNotice = "paused" | "retry" | "waiting" | "dead_letter" | "none";

/** The one banner to show. Paused wins: the worker skips disabled destinations. */
export function deliveryNotice(delivery: Delivery, destination: Destination): DeliveryNotice {
  if (isPaused(delivery, destination)) return "paused";
  if (delivery.status === "retry_scheduled") return "retry";
  if (delivery.status === "pending") return "waiting";
  if (delivery.status === "dead_letter") return "dead_letter";
  return "none";
}

const DEAD_LETTER_REASONS: Record<string, string> = {
  max_attempts_exhausted: "Every allowed attempt failed.",
  non_retryable_response: "The destination answered with a status that is not retried.",
  destination_rejected:
    "The destination could not be used: its URL was rejected or its auth header could not be read.",
  retries_not_enabled: "Retries were not enabled when this delivery failed.",
};

/** Plain words for a known reason, `null` otherwise (the raw value is then shown). */
export function deadLetterReasonText(reason: string | null): string | null {
  // `hasOwn` so values like "toString" don't resolve to prototype members.
  return reason !== null && Object.hasOwn(DEAD_LETTER_REASONS, reason)
    ? DEAD_LETTER_REASONS[reason]!
    : null;
}

export interface FooterLine {
  text: string;
  /** Rendered after `text`: "in 18s", then "due". */
  countdownTarget?: string;
  detail?: string;
}

/** What happens next, in one line. No backoff schedule: the API doesn't expose it. */
export function footerText(delivery: Delivery, destination: Destination): FooterLine {
  const { attempt_count: used, max_attempts: max } = delivery;
  const usedUp = `${used} of ${max} attempts used`;
  const next = `attempt ${used + 1} of ${max}`;
  if (isPaused(delivery, destination)) return { text: "Paused", detail: usedUp };
  switch (delivery.status) {
    case "retry_scheduled":
      return delivery.next_attempt_at
        ? { text: "Next retry", countdownTarget: delivery.next_attempt_at, detail: next }
        : { text: "Retry scheduled", detail: next };
    case "pending":
      return { text: "Waiting for a worker", detail: next };
    case "processing":
      return { text: `Attempt ${used} of ${max} in progress` };
    case "succeeded":
      return { text: `Delivered on attempt ${used} of ${max}` };
    case "dead_letter":
      return { text: "No more attempts. Replay the event to send it again." };
    case "cancelled":
      return { text: `Cancelled after ${used} of ${max} attempts.` };
    default:
      return { text: usedUp };
  }
}
