/** Samples copied from docs/EXPLORE_RESULT.md §12. */
import type { components } from "@/api/schema";

type Schemas = components["schemas"];

export const deadLetterDelivery: Schemas["DeliveryRead"] = {
  id: "d1000001-0000-4000-8000-000000000001",
  event_id: "a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63",
  destination_id: "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570",
  status: "dead_letter",
  attempt_count: 5,
  max_attempts: 5,
  next_attempt_at: "2026-12-10T14:11:21.900000Z",
  lease_expires_at: null,
  last_error_code: "http_500",
  dead_letter_reason: "max_attempts_exhausted",
  is_replay: false,
  created_at: "2026-12-10T14:10:00.123456Z",
  updated_at: "2026-12-10T14:11:22.100000Z",
  completed_at: "2026-12-10T14:11:22.100000Z",
};

export const retryScheduledDelivery: Schemas["DeliveryRead"] = {
  id: "d1000003-0000-4000-8000-000000000003",
  event_id: "29c5b8e0-4a1d-47f3-9b62-d8e3a0f1c574",
  destination_id: "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570",
  status: "retry_scheduled",
  attempt_count: 2,
  max_attempts: 5,
  next_attempt_at: "2026-12-10T14:25:11.300000Z",
  lease_expires_at: null,
  last_error_code: "timeout",
  dead_letter_reason: null,
  is_replay: false,
  created_at: "2026-12-10T14:24:40.000000Z",
  updated_at: "2026-12-10T14:25:00.500000Z",
  completed_at: null,
};

/** Paused: its destination (`disabledDestination`) is disabled. */
export const pausedDelivery: Schemas["DeliveryRead"] = {
  id: "d1000004-0000-4000-8000-000000000004",
  event_id: "29c5b8e0-4a1d-47f3-9b62-d8e3a0f1c574",
  destination_id: "48a6e0d9-1f73-4c2b-8e5a-9b2c7d4f6a15",
  status: "pending",
  attempt_count: 0,
  max_attempts: 3,
  next_attempt_at: "2026-12-10T07:59:00.000000Z",
  lease_expires_at: null,
  last_error_code: null,
  dead_letter_reason: null,
  is_replay: false,
  created_at: "2026-12-10T07:59:00.000000Z",
  updated_at: "2026-12-10T07:59:00.000000Z",
  completed_at: null,
};

/** Waiting for its first attempt, to an active destination. */
export const pendingDelivery: Schemas["DeliveryRead"] = {
  ...pausedDelivery,
  id: "d1000007-0000-4000-8000-000000000007",
  destination_id: "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570",
  max_attempts: 5,
};

export const activeDestination: Schemas["DestinationRead"] = {
  id: "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570",
  project_id: "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  name: "Billing",
  url: "https://hooks.example.com/billing",
  status: "active",
  timeout_ms: 10000,
  max_attempts: 5,
  auth_header_name: "Authorization",
  has_auth_header: true,
  created_at: "2026-12-09T10:02:00.000000Z",
  updated_at: "2026-12-09T10:02:00.000000Z",
};

export const disabledDestination: Schemas["DestinationRead"] = {
  id: "48a6e0d9-1f73-4c2b-8e5a-9b2c7d4f6a15",
  project_id: "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  name: "Analytics",
  url: "https://collect.example.net/webhooks",
  status: "disabled",
  timeout_ms: 3000,
  max_attempts: 3,
  auth_header_name: null,
  has_auth_header: false,
  created_at: "2026-12-09T10:03:15.000000Z",
  updated_at: "2026-12-10T08:00:00.000000Z",
};

export const recoveredSummary: Schemas["DeliverySummary"] = {
  total: 2,
  by_status: {
    pending: 0,
    processing: 0,
    retry_scheduled: 0,
    succeeded: 1,
    dead_letter: 1,
    cancelled: 0,
  },
  overall_status: "failed",
};

export const inProgressSummary: Schemas["DeliverySummary"] = {
  total: 2,
  by_status: {
    pending: 1,
    processing: 0,
    retry_scheduled: 1,
    succeeded: 0,
    dead_letter: 0,
    cancelled: 0,
  },
  overall_status: "in_progress",
};

export const sampleHeaders: Schemas["EventDetail"]["headers"] = {
  host: "hooks.example.org",
  "content-type": "application/json",
  "x-event-id": "evt_1QF8aK2",
  authorization: "[REDACTED]",
  "x-api-key": "[REDACTED]",
  "x-forwarded-for": "192.0.2.10, 10.0.0.2",
};

export const sampleQueryParams: Schemas["EventDetail"]["query_params"] = {
  source: ["shop"],
  tag: ["a", "b"],
  access_token: ["[REDACTED]"],
};

export const eventSummaries: Schemas["EventSummary"][] = [
  {
    id: "a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63",
    endpoint_id: "7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90",
    project_id: "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
    external_event_id: "evt_1QF8aK2",
    method: "POST",
    content_type: "application/json",
    body_size: 444,
    source_ip: "203.0.113.24",
    received_at: "2026-12-10T14:10:00.123456Z",
    delivery_summary: {
      total: 2,
      by_status: {
        pending: 0,
        processing: 0,
        retry_scheduled: 0,
        succeeded: 1,
        dead_letter: 1,
        cancelled: 0,
      },
      overall_status: "failed",
    },
  },
  {
    id: "29c5b8e0-4a1d-47f3-9b62-d8e3a0f1c574",
    endpoint_id: "7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90",
    project_id: "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
    external_event_id: null,
    method: "POST",
    content_type: null,
    body_size: 0,
    source_ip: null,
    received_at: "2026-12-10T14:02:41.000210Z",
    delivery_summary: {
      total: 2,
      by_status: {
        pending: 1,
        processing: 0,
        retry_scheduled: 1,
        succeeded: 0,
        dead_letter: 0,
        cancelled: 0,
      },
      overall_status: "in_progress",
    },
  },
  {
    id: "6fb0d417-9c85-4e2a-8d3f-1a7c4b9e2058",
    endpoint_id: "c94b1f60-2d7a-4a8e-b3c5-6e0f9d2a1b47",
    project_id: "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
    external_event_id: null,
    method: "POST",
    content_type: "application/octet-stream",
    body_size: 4,
    source_ip: "198.51.100.7",
    received_at: "2026-12-09T17:55:19.770031Z",
    delivery_summary: {
      total: 2,
      by_status: {
        pending: 0,
        processing: 1,
        retry_scheduled: 0,
        succeeded: 0,
        dead_letter: 0,
        cancelled: 1,
      },
      overall_status: "in_progress",
    },
  },
];

/** Extra list item for merge, paging and gap tests. */
export function eventItem(n: number, receivedAt: string): Schemas["EventSummary"] {
  return {
    ...eventSummaries[0]!,
    id: `e0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    external_event_id: `evt_extra_${n}`,
    received_at: receivedAt,
  };
}

export const eventsPage = (
  items: Schemas["EventSummary"][],
  next_cursor: string | null = null,
): Schemas["Page_EventSummary_"] => ({ items, next_cursor });

export const successfulReplayDelivery: Schemas["DeliveryRead"] = {
  id: "d1000002-0000-4000-8000-000000000002",
  event_id: "a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63",
  destination_id: "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570",
  status: "succeeded",
  attempt_count: 1,
  max_attempts: 5,
  next_attempt_at: "2026-12-10T14:20:00.000000Z",
  lease_expires_at: null,
  last_error_code: null,
  dead_letter_reason: null,
  is_replay: true,
  created_at: "2026-12-10T14:20:00.000000Z",
  updated_at: "2026-12-10T14:20:00.480000Z",
  completed_at: "2026-12-10T14:20:00.480000Z",
};

export const processingDelivery: Schemas["DeliveryRead"] = {
  id: "d1000005-0000-4000-8000-000000000005",
  event_id: "6fb0d417-9c85-4e2a-8d3f-1a7c4b9e2058",
  destination_id: "b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570",
  status: "processing",
  attempt_count: 1,
  max_attempts: 5,
  next_attempt_at: "2026-12-10T14:30:00.000000Z",
  lease_expires_at: "2026-12-10T14:31:00.200000Z",
  last_error_code: null,
  dead_letter_reason: null,
  is_replay: false,
  created_at: "2026-12-10T14:30:00.000000Z",
  updated_at: "2026-12-10T14:30:00.200000Z",
  completed_at: null,
};

export const cancelledDelivery: Schemas["DeliveryRead"] = {
  id: "d1000006-0000-4000-8000-000000000006",
  event_id: "6fb0d417-9c85-4e2a-8d3f-1a7c4b9e2058",
  destination_id: "48a6e0d9-1f73-4c2b-8e5a-9b2c7d4f6a15",
  status: "cancelled",
  attempt_count: 0,
  max_attempts: 3,
  next_attempt_at: "2026-12-09T17:55:19.770031Z",
  lease_expires_at: null,
  last_error_code: null,
  dead_letter_reason: null,
  is_replay: false,
  created_at: "2026-12-09T17:55:19.770031Z",
  updated_at: "2026-12-09T18:10:00.000000Z",
  completed_at: "2026-12-09T18:10:00.000000Z",
};

/** The JSON payload of the §12 detail, single line as received. */
export const SAMPLE_BODY =
  '{"id":"evt_1QF8aK2","type":"order.completed","livemode":false,"data":{"order":{"id":"ord_88213","currency":"ARS","total":48250.75,"customer":{"id":"cus_5531","name":"Alex Example","email":"alex@example.com","address":{"city":"Córdoba","country":"AR"}},"items":[{"sku":"KB-75","qty":1,"unit_price":42000.0,"tags":["hardware","keyboard"]},{"sku":"CBL-USB-C","qty":2,"unit_price":3125.375,"tags":[]}],"metadata":{"channel":"web","coupon":null}}}}';

/** §12 event detail: failed, with one dead letter and one successful replay. */
export const eventDetailSample: Schemas["EventDetail"] = {
  ...eventSummaries[0]!,
  headers: sampleHeaders,
  query_params: sampleQueryParams,
  body: SAMPLE_BODY,
  body_base64: null,
  deliveries: [deadLetterDelivery, successfulReplayDelivery],
};

export function eventDetail(
  overrides: Partial<Schemas["EventDetail"]> = {},
): Schemas["EventDetail"] {
  return { ...eventDetailSample, ...overrides };
}

/** Binary body (`body_base64`), 4 bytes. */
export const binaryEventDetail: Schemas["EventDetail"] = eventDetail({
  content_type: "application/octet-stream",
  body_size: 4,
  body: null,
  body_base64: "iVBORw==",
});

/** Empty body: `""`, not null. */
export const emptyEventDetail: Schemas["EventDetail"] = eventDetail({
  content_type: null,
  body_size: 0,
  body: "",
  body_base64: null,
});

const attempt = (
  overrides: Partial<Schemas["AttemptRead"]> & Pick<Schemas["AttemptRead"], "id">,
): Schemas["AttemptRead"] => ({
  delivery_id: deadLetterDelivery.id,
  attempt_number: 1,
  outcome: "retryable_error",
  http_status: null,
  error_code: null,
  error_message: null,
  response_excerpt: null,
  started_at: "2026-12-10T14:10:00.500000Z",
  finished_at: "2026-12-10T14:10:00.620000Z",
  duration_ms: 118,
  ...overrides,
});

/** §12 attempts of `deadLetterDelivery`. */
export const httpErrorAttempt = attempt({
  id: "a1000001-0000-4000-8000-000000000001",
  http_status: 500,
  error_code: "http_500",
  error_message: "The destination answered with a retryable error status.",
  response_excerpt: '{"error":"database is locked"}',
});

export const timeoutAttempt = attempt({
  id: "a1000002-0000-4000-8000-000000000002",
  attempt_number: 2,
  error_code: "timeout",
  error_message: "Request timed out.",
  started_at: "2026-12-10T14:10:07.000000Z",
  finished_at: "2026-12-10T14:10:17.004000Z",
  duration_ms: 10003,
});

export const abandonedAttempt = attempt({
  id: "a1000003-0000-4000-8000-000000000003",
  attempt_number: 3,
  outcome: "abandoned",
  error_code: "lease_expired",
  error_message: "The worker did not report a result before its lease expired.",
  started_at: "2026-12-10T14:10:28.000000Z",
  finished_at: "2026-12-10T14:11:29.000000Z",
  duration_ms: null,
});

export const sampleAttempts = [httpErrorAttempt, timeoutAttempt, abandonedAttempt];

export const successAttempt = attempt({
  id: "a1000004-0000-4000-8000-000000000004",
  outcome: "success",
  http_status: 200,
  response_excerpt: "ok",
});

export const permanentErrorAttempt = attempt({
  id: "a1000005-0000-4000-8000-000000000005",
  outcome: "permanent_error",
  http_status: 404,
  error_code: "http_404",
  error_message: "The destination answered with a non-retryable status.",
  response_excerpt: "Not Found",
});

export const inProgressAttempt = attempt({
  id: "a1000006-0000-4000-8000-000000000006",
  outcome: "in_progress",
  finished_at: null,
  duration_ms: null,
});

export const emptyExcerptAttempt = attempt({
  id: "a1000007-0000-4000-8000-000000000007",
  outcome: "success",
  http_status: 204,
  response_excerpt: "",
});

export const htmlExcerptAttempt = attempt({
  id: "a1000008-0000-4000-8000-000000000008",
  http_status: 503,
  error_code: "http_503",
  error_message: "The destination answered with a retryable error status.",
  response_excerpt: "<h1>503</h1>",
});

export const attemptList = (
  items: Schemas["AttemptRead"][],
): { items: Schemas["AttemptRead"][] } => ({ items });

/** Extra list item for merge, paging and gap tests. */
export function deliveryItem(
  n: number,
  createdAt: string,
  overrides: Partial<Schemas["DeliveryRead"]> = {},
): Schemas["DeliveryRead"] {
  return {
    ...deadLetterDelivery,
    id: `d9000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    created_at: createdAt,
    updated_at: createdAt,
    completed_at: createdAt,
    ...overrides,
  };
}

export const deliveriesPage = (
  items: Schemas["DeliveryRead"][],
  next_cursor: string | null = null,
): Schemas["Page_DeliveryRead_"] => ({ items, next_cursor });

/** §12 statistics overview. */
export const statsOverview: Schemas["StatsOverview"] = {
  from: "2026-12-09T15:00:00Z",
  to: "2026-12-10T15:00:00Z",
  events_received: 128,
  deliveries: {
    total: 240,
    by_status: {
      pending: 3,
      processing: 1,
      retry_scheduled: 4,
      succeeded: 221,
      dead_letter: 9,
      cancelled: 2,
    },
    success_rate: 0.9609,
  },
  attempts: {
    total: 287,
    retries: 51,
    latency_ms: { avg: 182.4, p95: 941.0, sample_count: 284 },
  },
};

/** §12 statistics timeseries. */
const statusCounts = (
  counts: Partial<Schemas["DeliveryStatusCounts"]> = {},
): Schemas["DeliveryStatusCounts"] => ({
  pending: 0,
  processing: 0,
  retry_scheduled: 0,
  succeeded: 0,
  dead_letter: 0,
  cancelled: 0,
  ...counts,
});

const bucket = (
  start: string,
  events_received = 0,
  counts: Partial<Schemas["DeliveryStatusCounts"]> = {},
): Schemas["TimeseriesBucket"] => {
  const by_status = statusCounts(counts);
  const total = Object.values(by_status).reduce((sum, n) => sum + n, 0);
  return { start, events_received, deliveries: { total, by_status } };
};

export const statsTimeseries: Schemas["StatsTimeseries"] = {
  from: "2026-12-10T12:00:00Z",
  to: "2026-12-10T15:00:00Z",
  bucket: "hour",
  buckets: [
    bucket("2026-12-10T12:00:00Z", 4, { succeeded: 8 }),
    bucket("2026-12-10T13:00:00Z"),
    bucket("2026-12-10T14:00:00Z", 6, {
      pending: 1,
      processing: 1,
      retry_scheduled: 2,
      succeeded: 6,
      dead_letter: 2,
    }),
  ],
};

/** A window with no activity. */
export const emptyStatsOverview: Schemas["StatsOverview"] = {
  from: statsOverview.from,
  to: statsOverview.to,
  events_received: 0,
  deliveries: { total: 0, by_status: statusCounts(), success_rate: null },
  attempts: { total: 0, retries: 0, latency_ms: { avg: null, p95: null, sample_count: 0 } },
};

/** Zero-filled, UTC-aligned buckets covering `from` to `to`, like the API builds them. */
export function timeseries({
  from,
  to,
  bucket: size,
}: {
  from: string;
  to: string;
  bucket: "hour" | "day";
}): Schemas["StatsTimeseries"] {
  const step = size === "hour" ? 3_600_000 : 86_400_000;
  const end = Date.parse(to);
  const buckets: Schemas["TimeseriesBucket"][] = [];
  for (let start = Math.floor(Date.parse(from) / step) * step; start < end; start += step) {
    buckets.push(bucket(new Date(start).toISOString().replace(".000Z", "Z")));
  }
  return { from, to, bucket: size, buckets };
}

/** §12 projects, newest first. */
export const paymentsProject: Schemas["ProjectRead"] = {
  id: "1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  name: "Payments",
  description: "Provider webhooks",
  created_at: "2026-12-10T14:05:11.384120Z",
  updated_at: "2026-12-10T14:05:11.384120Z",
};

export const shopProject: Schemas["ProjectRead"] = {
  id: "5d1a7c90-3b2e-4f41-9a86-0c7d2e8b4a12",
  name: "Shop",
  description: null,
  created_at: "2026-12-10T14:01:07.220315Z",
  updated_at: "2026-12-10T14:01:07.220315Z",
};

export const sampleProjects = [paymentsProject, shopProject];

export const activeEndpoint: Schemas["EndpointRead"] = {
  id: "7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90",
  project_id: paymentsProject.id,
  name: "orders",
  token_prefix: "Ab3dE9xQ",
  status: "active",
  signature_header: "X-Signature",
  has_signature_secret: true,
  event_id_header: "X-Event-Id",
  created_at: "2026-12-09T10:00:00.120000Z",
  updated_at: "2026-12-09T10:00:00.120000Z",
  revoked_at: null,
};

export const disabledEndpoint: Schemas["EndpointRead"] = {
  id: "c94b1f60-2d7a-4a8e-b3c5-6e0f9d2a1b47",
  project_id: paymentsProject.id,
  name: "refunds (sandbox)",
  token_prefix: "Qm7rT2wK",
  status: "disabled",
  signature_header: "X-Signature",
  has_signature_secret: false,
  event_id_header: null,
  created_at: "2026-12-08T09:12:44.500100Z",
  updated_at: "2026-12-09T18:30:02.000410Z",
  revoked_at: null,
};

export const revokedEndpoint: Schemas["EndpointRead"] = {
  id: "e1d70a35-8c42-4b19-9f2d-37a6c5b0e814",
  project_id: paymentsProject.id,
  name: "legacy",
  token_prefix: "Xz9pLm4N",
  status: "revoked",
  signature_header: "X-Hub-Signature-256",
  has_signature_secret: true,
  event_id_header: null,
  created_at: "2026-12-04T11:00:00.000900Z",
  updated_at: "2026-12-07T16:45:10.220000Z",
  revoked_at: "2026-12-07T16:45:10.220000Z",
};

/** The token of `createdEndpoint`: long enough not to appear anywhere by chance. */
export const CREATED_TOKEN = "Ab3dE9xQhT7kLmN2pQrS5uVwXyZ0aBcDeFgHiJkLmNo";

/** §12 create response of `activeEndpoint`, without a secret: the only one with the token. */
export const createdEndpoint: Schemas["EndpointCreated"] = {
  ...activeEndpoint,
  has_signature_secret: false,
  token: CREATED_TOKEN,
  ingest_url: `http://localhost:8000/ingest/${CREATED_TOKEN}`,
};

export const sampleEndpoints = [activeEndpoint, disabledEndpoint, revokedEndpoint];
export const sampleDestinations = [activeDestination, disabledDestination];

export const projectsPage = (
  items: Schemas["ProjectRead"][],
  next_cursor: string | null = null,
): Schemas["Page_ProjectRead_"] => ({ items, next_cursor });

export const endpointsPage = (
  items: Schemas["EndpointRead"][],
  next_cursor: string | null = null,
): Schemas["Page_EndpointRead_"] => ({ items, next_cursor });

export const destinationsPage = (
  items: Schemas["DestinationRead"][],
  next_cursor: string | null = null,
): Schemas["Page_DestinationRead_"] => ({ items, next_cursor });
