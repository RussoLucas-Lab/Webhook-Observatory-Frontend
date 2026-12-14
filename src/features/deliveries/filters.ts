/** Deliveries filters: the URL search params are the only source of truth. */
import { DELIVERY_STATUSES, type DeliveryStatus } from "@/lib/status";
import { isUuid } from "@/lib/utils";

export interface DeliveriesFilters {
  /** The selected status tab; absent means All. */
  status?: DeliveryStatus;
  destinationId?: string;
  eventId?: string;
}

/** Same names as the API. */
const KEYS = {
  status: "status",
  destinationId: "destination_id",
  eventId: "event_id",
} as const satisfies Record<keyof DeliveriesFilters, string>;

function parseUuid(value: string | null): string | undefined {
  return value && isUuid(value) ? value : undefined;
}

/** Never returns undefined-valued keys, so two parses of the same filters are equal. */
export function parseFilters(params: URLSearchParams): DeliveriesFilters {
  const filters: DeliveriesFilters = {};
  const status = DELIVERY_STATUSES.find((s) => s === params.get(KEYS.status));
  if (status) filters.status = status;
  const destinationId = parseUuid(params.get(KEYS.destinationId));
  if (destinationId) filters.destinationId = destinationId;
  const eventId = parseUuid(params.get(KEYS.eventId));
  if (eventId) filters.eventId = eventId;
  return filters;
}

/** Writes `filters` over `base`, keeping params that aren't filters (e.g. the open sheet). */
export function serialiseFilters(
  filters: DeliveriesFilters,
  base?: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);
  for (const [field, key] of Object.entries(KEYS)) {
    const value = filters[field as keyof DeliveriesFilters];
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return params;
}

/** The status tab is not a filter that "Clear all" removes. */
export function clearFilters(base: URLSearchParams): URLSearchParams {
  return serialiseFilters({ status: parseFilters(base).status }, base);
}

export function hasActiveFilters(filters: DeliveriesFilters): boolean {
  return Boolean(filters.destinationId || filters.eventId);
}

export interface DeliveriesApiQuery {
  [key: string]: string | undefined;
  status?: DeliveryStatus;
  destination_id?: string;
  event_id?: string;
}

export function toApiQuery(filters: DeliveriesFilters): DeliveriesApiQuery {
  const query: DeliveriesApiQuery = {};
  if (filters.status) query.status = filters.status;
  if (filters.destinationId) query.destination_id = filters.destinationId;
  if (filters.eventId) query.event_id = filters.eventId;
  return query;
}
