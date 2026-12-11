/** Events filters: the URL search params are the only source of truth. */
import { formatUtc } from "@/lib/format";
import { EVENT_STATUSES, type OverallDeliveryStatus } from "@/lib/status";

export const EVENT_RANGES = ["1h", "24h", "7d"] as const;
export type EventRange = (typeof EVENT_RANGES)[number];

export const RANGE_LABELS: Record<EventRange, string> = {
  "1h": "Last 1 hour",
  "24h": "Last 24 hours",
  "7d": "Last 7 days",
};

const RANGE_MS: Record<EventRange, number> = {
  "1h": 3_600_000,
  "24h": 24 * 3_600_000,
  "7d": 7 * 24 * 3_600_000,
};

export const EXTERNAL_ID_MAX = 255;

export interface EventsFilters {
  projectId?: string;
  endpointId?: string;
  externalEventId?: string;
  deliveryStatus?: OverallDeliveryStatus;
  range?: EventRange;
  /** UTC ISO instants, only meaningful without `range`. */
  from?: string;
  to?: string;
}

/** Same names as the API, plus `range` for relative windows. */
const KEYS = {
  projectId: "project_id",
  endpointId: "endpoint_id",
  externalEventId: "external_event_id",
  deliveryStatus: "delivery_status",
  range: "range",
  from: "from",
  to: "to",
} as const satisfies Record<keyof EventsFilters, string>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

function parseUuid(value: string | null): string | undefined {
  return value && UUID.test(value) ? value : undefined;
}

/** Offset-less dates are ambiguous (and rejected by the API), so they are dropped. */
function parseInstant(value: string | null): string | undefined {
  if (!value || !WITH_OFFSET.test(value)) return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

/** Never returns undefined-valued keys, so two parses of the same filters are equal. */
export function parseFilters(params: URLSearchParams): EventsFilters {
  const filters: EventsFilters = {};

  const projectId = parseUuid(params.get(KEYS.projectId));
  if (projectId) filters.projectId = projectId;
  const endpointId = parseUuid(params.get(KEYS.endpointId));
  if (endpointId) filters.endpointId = endpointId;

  const externalId = params.get(KEYS.externalEventId)?.trim();
  if (externalId && externalId.length <= EXTERNAL_ID_MAX) filters.externalEventId = externalId;

  const status = params.get(KEYS.deliveryStatus);
  const deliveryStatus = EVENT_STATUSES.find((s) => s === status);
  if (deliveryStatus) filters.deliveryStatus = deliveryStatus;

  const range = EVENT_RANGES.find((r) => r === params.get(KEYS.range));
  if (range) {
    filters.range = range;
  } else {
    const from = parseInstant(params.get(KEYS.from));
    if (from) filters.from = from;
    const to = parseInstant(params.get(KEYS.to));
    if (to) filters.to = to;
  }
  return filters;
}

/** Writes `filters` over `base`, keeping params that aren't events filters. */
export function serialiseFilters(filters: EventsFilters, base?: URLSearchParams): URLSearchParams {
  const params = new URLSearchParams(base);
  for (const [field, key] of Object.entries(KEYS)) {
    const isBound = field === "from" || field === "to";
    const value = isBound && filters.range ? undefined : filters[field as keyof EventsFilters];
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return params;
}

export function clearFilters(base: URLSearchParams): URLSearchParams {
  return serialiseFilters({}, base);
}

export function hasActiveFilters(filters: EventsFilters): boolean {
  return Object.values(filters).some(Boolean);
}

export interface EventsApiQuery {
  [key: string]: string | undefined;
  project_id?: string;
  endpoint_id?: string;
  external_event_id?: string;
  delivery_status?: OverallDeliveryStatus;
  from?: string;
  to?: string;
}

export function toApiQuery(filters: EventsFilters, now: number): EventsApiQuery {
  const query: EventsApiQuery = {};
  if (filters.projectId) query.project_id = filters.projectId;
  if (filters.endpointId) query.endpoint_id = filters.endpointId;
  if (filters.externalEventId) query.external_event_id = filters.externalEventId;
  if (filters.deliveryStatus) query.delivery_status = filters.deliveryStatus;
  if (filters.range) {
    query.from = new Date(now - RANGE_MS[filters.range]).toISOString();
  } else {
    if (filters.from) query.from = filters.from;
    if (filters.to) query.to = filters.to;
  }
  return query;
}

/** Value of the "range" chip, or null without a time filter. */
export function rangeChipValue({ range, from, to }: EventsFilters): string | null {
  if (range) return `last ${range}`;
  if (!from && !to) return null;
  const bound = (iso: string | undefined) => (iso ? formatUtc(iso) : "…");
  return `${bound(from)} → ${bound(to)}`;
}

/** Sets the project, dropping an endpoint known to belong to another one. */
export function withProject(
  filters: EventsFilters,
  projectId: string,
  endpoints: ReadonlyMap<string, { projectId: string }>,
): EventsFilters {
  const next: EventsFilters = { ...filters, projectId };
  const owner = next.endpointId ? endpoints.get(next.endpointId)?.projectId : undefined;
  if (owner && owner !== projectId) delete next.endpointId;
  return next;
}
