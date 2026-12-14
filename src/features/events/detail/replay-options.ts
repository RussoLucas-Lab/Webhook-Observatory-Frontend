import type { components } from "@/api/schema";

type Schemas = components["schemas"];

export interface ReplayOption {
  id: string;
  name: string;
  status: string;
  /** Linked to the event's endpoint. Replay works for any active project destination. */
  linked: boolean;
  /** Only active destinations can receive a replay. */
  selectable: boolean;
}

/** Linked first, then the rest; each group by name. */
export function buildReplayOptions(
  destinations: readonly Pick<Schemas["DestinationRead"], "id" | "name" | "status">[],
  linkedIds: ReadonlySet<string>,
): ReplayOption[] {
  return destinations
    .map((d) => ({
      id: d.id,
      name: d.name,
      status: d.status,
      linked: linkedIds.has(d.id),
      selectable: d.status === "active",
    }))
    .sort((a, b) => Number(b.linked) - Number(a.linked) || a.name.localeCompare(b.name));
}

/**
 * The destination of the latest dead letter if it can receive a replay, else the first
 * active linked destination, else nothing. `deliveries` come oldest first.
 */
export function preselect(
  options: readonly ReplayOption[],
  deliveries: readonly Pick<Schemas["DeliveryRead"], "status" | "destination_id">[],
): string | null {
  const latestDead = [...deliveries]
    .reverse()
    .find((delivery) => delivery.status === "dead_letter");
  const failed = options.find((o) => o.id === latestDead?.destination_id);
  if (failed?.selectable) return failed.id;
  return options.find((o) => o.linked && o.selectable)?.id ?? null;
}

/**
 * For a replay started from a delivery: that destination or nothing. Silently choosing
 * another one would be wrong for an action that is not idempotent.
 */
export function preselectDestination(
  options: readonly ReplayOption[],
  destinationId: string,
): string | null {
  return options.find((o) => o.id === destinationId && o.selectable)?.id ?? null;
}
