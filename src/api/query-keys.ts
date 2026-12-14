type Params = Record<string, unknown>;

/**
 * Hierarchical query keys. Invalidate by prefix (e.g. `queryKeys.projects.all`) and never
 * build keys by hand.
 */
export const queryKeys = {
  health: (baseUrl: string) => ["health", baseUrl] as const,
  projects: {
    all: ["projects"] as const,
    lists: () => ["projects", "list"] as const,
    list: (params: Params = {}) => ["projects", "list", params] as const,
    detail: (id: string) => ["projects", "detail", id] as const,
    endpoints: (projectId: string, params: Params = {}) =>
      ["projects", "detail", projectId, "endpoints", params] as const,
    destinations: (projectId: string, params: Params = {}) =>
      ["projects", "detail", projectId, "destinations", params] as const,
  },
  endpoints: {
    all: ["endpoints"] as const,
    detail: (id: string) => ["endpoints", "detail", id] as const,
    /** Destinations linked to the endpoint. */
    destinations: (id: string, params: Params = {}) =>
      ["endpoints", "detail", id, "destinations", params] as const,
  },
  destinations: {
    all: ["destinations"] as const,
    detail: (id: string) => ["destinations", "detail", id] as const,
    deliveries: (id: string, params: Params = {}) =>
      ["destinations", "detail", id, "deliveries", params] as const,
  },
  events: {
    all: ["events"] as const,
    lists: () => ["events", "list"] as const,
    list: (params: Params = {}) => ["events", "list", params] as const,
    /** The polled first page. Nested under `lists()` so invalidation covers it. */
    head: (params: Params = {}) => ["events", "list", "head", params] as const,
    /** A short, non-paginated read of the newest ones. Also covered by `lists()`. */
    latest: (params: Params = {}) => ["events", "list", "latest", params] as const,
    detail: (id: string) => ["events", "detail", id] as const,
    deliveries: (id: string) => ["events", "detail", id, "deliveries"] as const,
  },
  deliveries: {
    all: ["deliveries"] as const,
    lists: () => ["deliveries", "list"] as const,
    list: (params: Params = {}) => ["deliveries", "list", params] as const,
    /** The polled first page. Nested under `lists()` so invalidation covers it. */
    head: (params: Params = {}) => ["deliveries", "list", "head", params] as const,
    /** A short, non-paginated read of the newest ones. Also covered by `lists()`. */
    latest: (params: Params = {}) => ["deliveries", "list", "latest", params] as const,
    detail: (id: string) => ["deliveries", "detail", id] as const,
    attempts: (id: string) => ["deliveries", "detail", id, "attempts"] as const,
  },
  stats: {
    all: ["stats"] as const,
    overview: (params: Params = {}) => ["stats", "overview", params] as const,
    timeseries: (params: Params = {}) => ["stats", "timeseries", params] as const,
  },
} as const;
