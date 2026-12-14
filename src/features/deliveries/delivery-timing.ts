import type { components } from "@/api/schema";
import { deliveryDisplayStatus, hasCountdown } from "@/lib/status";

type Schemas = components["schemas"];

export type DeliveryTiming =
  | { kind: "countdown"; target: string; prefix: "retry in" | "due in" }
  | { kind: "paused" }
  | { kind: "processing" }
  | { kind: "completed"; at: string }
  | { kind: "none" };

/** What the timing cell of a delivery row shows. `destination` is undefined while unresolved. */
export function deliveryTiming(
  delivery: Schemas["DeliveryRead"],
  destination?: { status: string },
): DeliveryTiming {
  if (hasCountdown(delivery, destination) && delivery.next_attempt_at) {
    return {
      kind: "countdown",
      target: delivery.next_attempt_at,
      prefix: delivery.status === "retry_scheduled" ? "retry in" : "due in",
    };
  }
  if (deliveryDisplayStatus(delivery, destination) === "paused") return { kind: "paused" };
  if (delivery.status === "processing") return { kind: "processing" };
  if (delivery.completed_at) return { kind: "completed", at: delivery.completed_at };
  return { kind: "none" };
}
