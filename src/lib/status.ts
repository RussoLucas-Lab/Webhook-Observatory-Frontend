import {
  Ban,
  Check,
  Circle,
  CircleDot,
  CircleHelp,
  CircleSlash,
  Minus,
  Pause,
  RotateCw,
  X,
  type LucideIcon,
} from "lucide-react";
import type { components } from "@/api/schema";

type Schemas = components["schemas"];

export type DeliveryStatus = Schemas["DeliveryStatus"];
export type AttemptOutcome = Schemas["AttemptOutcome"];
export type EndpointStatus = Schemas["EndpointStatus"];
export type DestinationStatus = Schemas["DestinationStatus"];
export type OverallDeliveryStatus = Schemas["OverallDeliveryStatus"];

/** `paused` is derived in the UI; the API never returns it. */
export type DeliveryDisplayStatus = DeliveryStatus | "paused";

export type StatusKind = "delivery" | "attempt" | "endpoint" | "destination" | "event";

export type StatusTone =
  "succeeded" | "dead" | "retry" | "processing" | "pending" | "paused" | "neutral";

export interface StatusMeta {
  tone: StatusTone;
  icon: LucideIcon;
  label: string;
  pulse?: boolean;
  strong?: boolean;
  unknown?: boolean;
}

const delivery = {
  pending: { tone: "pending", icon: Circle, label: "Pending" },
  processing: { tone: "processing", icon: CircleDot, label: "Processing", pulse: true },
  retry_scheduled: { tone: "retry", icon: RotateCw, label: "Retry scheduled" },
  succeeded: { tone: "succeeded", icon: Check, label: "Succeeded" },
  dead_letter: { tone: "dead", icon: X, label: "Dead letter", strong: true },
  cancelled: { tone: "neutral", icon: Ban, label: "Cancelled" },
  paused: { tone: "paused", icon: Pause, label: "Paused — destination disabled" },
} satisfies Record<DeliveryDisplayStatus, StatusMeta>;

const attempt = {
  in_progress: { tone: "processing", icon: CircleDot, label: "In progress", pulse: true },
  success: { tone: "succeeded", icon: Check, label: "Success" },
  retryable_error: { tone: "retry", icon: RotateCw, label: "Retryable error" },
  permanent_error: { tone: "dead", icon: X, label: "Permanent error" },
  abandoned: { tone: "paused", icon: CircleSlash, label: "Abandoned" },
} satisfies Record<AttemptOutcome, StatusMeta>;

const destination = {
  active: { tone: "succeeded", icon: CircleDot, label: "Active" },
  disabled: { tone: "pending", icon: Circle, label: "Disabled" },
} satisfies Record<DestinationStatus, StatusMeta>;

const endpoint = {
  ...destination,
  revoked: { tone: "dead", icon: Ban, label: "Revoked" },
} satisfies Record<EndpointStatus, StatusMeta>;

const event = {
  no_deliveries: { tone: "neutral", icon: Minus, label: "No deliveries" },
  failed: { tone: "dead", icon: X, label: "Failed" },
  in_progress: { tone: "processing", icon: CircleDot, label: "In progress", pulse: true },
  succeeded: { tone: "succeeded", icon: Check, label: "Succeeded" },
  cancelled: { tone: "neutral", icon: Ban, label: "Cancelled" },
} satisfies Record<OverallDeliveryStatus, StatusMeta>;

const STATUS_MAP: Record<StatusKind, Record<string, StatusMeta>> = {
  delivery,
  attempt,
  endpoint,
  destination,
  event,
};

/** Fails to compile unless the list names every member of `T`. */
const allOf =
  <T extends string>() =>
  <const L extends readonly T[]>(list: L & ([T] extends [L[number]] ? unknown : never)) =>
    list as readonly T[];

export const DELIVERY_STATUSES = allOf<DeliveryStatus>()([
  "pending",
  "processing",
  "retry_scheduled",
  "succeeded",
  "dead_letter",
  "cancelled",
]);
export const ATTEMPT_OUTCOMES = allOf<AttemptOutcome>()([
  "in_progress",
  "success",
  "retryable_error",
  "permanent_error",
  "abandoned",
]);
export const ENDPOINT_STATUSES = allOf<EndpointStatus>()(["active", "disabled", "revoked"]);
export const DESTINATION_STATUSES = allOf<DestinationStatus>()(["active", "disabled"]);
export const EVENT_STATUSES = allOf<OverallDeliveryStatus>()([
  "no_deliveries",
  "failed",
  "in_progress",
  "succeeded",
  "cancelled",
]);

export function getStatusMeta(kind: StatusKind, value: string): StatusMeta {
  const map = STATUS_MAP[kind];
  // `hasOwn` so values like "toString" don't resolve to prototype members.
  const known = Object.hasOwn(map, value) ? map[value] : undefined;
  return known ?? { tone: "pending", icon: CircleHelp, label: value, unknown: true };
}

/** CSS reference for consumers that can't use Tailwind classes (charts, SVG). */
export function statusToneVar(tone: StatusTone): string {
  return `var(--wo-status-${tone})`;
}

type DeliveryLike = Pick<Schemas["DeliveryRead"], "status">;
/** The name index only knows the status as a string. */
type DestinationLike = { status: string };

/** `destination` is `undefined` while its name is still being resolved. */
export function isPaused(delivery: DeliveryLike, destination?: DestinationLike): boolean {
  return canCancel(delivery.status) && destination?.status === "disabled";
}

export function deliveryDisplayStatus(
  delivery: DeliveryLike,
  destination?: DestinationLike,
): DeliveryDisplayStatus {
  return isPaused(delivery, destination) ? "paused" : delivery.status;
}

/**
 * Whether `next_attempt_at` is meaningful enough to count down to. The worker skips disabled
 * destinations, so a paused delivery never has a countdown.
 */
export function hasCountdown(delivery: DeliveryLike, destination?: DestinationLike): boolean {
  return canCancel(delivery.status) && !isPaused(delivery, destination);
}

export function isRecovered(summary: Schemas["DeliverySummary"]): boolean {
  return summary.overall_status === "failed" && summary.by_status.succeeded > 0;
}

export function isTerminal(status: string): boolean {
  return status === "succeeded" || status === "dead_letter" || status === "cancelled";
}

export function canCancel(status: string): boolean {
  return status === "pending" || status === "retry_scheduled";
}
