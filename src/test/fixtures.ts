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
