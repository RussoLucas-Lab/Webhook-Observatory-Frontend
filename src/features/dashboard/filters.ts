/** Dashboard filters: the URL search params are the only source of truth. */
import { isUuid } from "@/lib/utils";

export const STATS_WINDOWS = ["1h", "24h", "7d"] as const;
export const STATS_BUCKETS = ["hour", "day"] as const;

export type StatsWindow = (typeof STATS_WINDOWS)[number];
export type StatsBucket = (typeof STATS_BUCKETS)[number];

const HOUR_MS = 3_600_000;
export const WINDOW_MS: Record<StatsWindow, number> = {
  "1h": HOUR_MS,
  "24h": 24 * HOUR_MS,
  "7d": 7 * 24 * HOUR_MS,
};
const BUCKET_MS: Record<StatsBucket, number> = { hour: HOUR_MS, day: 24 * HOUR_MS };
/** The API's limit on a series. */
export const MAX_BUCKETS = 744;

const DEFAULT_WINDOW: StatsWindow = "24h";
const DEFAULT_BUCKET: StatsBucket = "hour";

/** One value, so an endpoint and a destination filter can't both be represented. */
export interface FilterTarget {
  kind: "endpoint" | "destination";
  id: string;
}

export interface DashboardFilters {
  window: StatsWindow;
  bucket: StatsBucket;
  target?: FilterTarget;
}

/** Same names as the API. */
const ID_KEYS = { endpoint: "endpoint_id", destination: "destination_id" } as const;

/** Worst case: a window that isn't aligned to bucket bounds touches one bucket more. */
export function maxBuckets(window: StatsWindow, bucket: StatsBucket): number {
  return Math.ceil(WINDOW_MS[window] / BUCKET_MS[bucket]) + 1;
}

/** Day is also off for 1h, where it would only draw one or two bars. */
export function isBucketAllowed(window: StatsWindow, bucket: StatsBucket): boolean {
  if (window === "1h" && bucket === "day") return false;
  return maxBuckets(window, bucket) <= MAX_BUCKETS;
}

export function withWindow(filters: DashboardFilters, window: StatsWindow): DashboardFilters {
  const bucket = isBucketAllowed(window, filters.bucket) ? filters.bucket : DEFAULT_BUCKET;
  return { ...filters, window, bucket };
}

/** Invalid values fall back to the defaults. With both ids, `endpoint_id` wins. */
export function parseFilters(params: URLSearchParams): DashboardFilters {
  const window = STATS_WINDOWS.find((w) => w === params.get("window")) ?? DEFAULT_WINDOW;
  const requested = STATS_BUCKETS.find((b) => b === params.get("bucket")) ?? DEFAULT_BUCKET;
  const bucket = isBucketAllowed(window, requested) ? requested : DEFAULT_BUCKET;

  const filters: DashboardFilters = { window, bucket };
  for (const kind of ["endpoint", "destination"] as const) {
    const id = params.get(ID_KEYS[kind]);
    if (isUuid(id)) {
      filters.target = { kind, id };
      break;
    }
  }
  return filters;
}

/** Writes `filters` over `base`, leaving defaults out and keeping unrelated params. */
export function serialiseFilters(
  filters: DashboardFilters,
  base?: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);
  const values = {
    window: filters.window === DEFAULT_WINDOW ? undefined : filters.window,
    bucket: filters.bucket === DEFAULT_BUCKET ? undefined : filters.bucket,
    endpoint_id: filters.target?.kind === "endpoint" ? filters.target.id : undefined,
    destination_id: filters.target?.kind === "destination" ? filters.target.id : undefined,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return params;
}

export interface ApiFilter {
  endpoint_id?: string;
  destination_id?: string;
}

export function toApiFilter(target: FilterTarget | undefined): ApiFilter {
  return target ? { [ID_KEYS[target.kind]]: target.id } : {};
}
