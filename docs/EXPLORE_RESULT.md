# Webhook Observatory — Backend Inventory (for frontend design)

> Generated on 2026-12-10 from commit `a23fc32`; refreshed the same day at `b21b7cd`.

**How this was verified.** The first version read all application code under `app/`, fetched the
OpenAPI document, made read-only `GET` calls against the local stack and checked error and CORS
behaviour in-process. The refresh covers `document-error-responses`, `delivery-stats` and
`event-delivery-summary`: the OpenAPI document was generated again and the changed code was read.
No live calls were made for the refresh, and sample values are fictitious. Sections that those
changes did not touch were not verified again.

---

## 1. Product summary

Webhook Observatory gives external services secret URLs to send webhooks to, stores every accepted
request byte for byte, and forwards it in the background to configured HTTP destinations. Failed
forwards are retried with exponential backoff and end in a dead-letter state when they cannot
succeed. An operator can inspect events, delivery attempts and destination responses, cancel waiting
deliveries and replay any stored event. There is a single operator, authenticated by one static API
key.

**UI users and goals (inferred from features and `docs/product.md`)**

- One operator or developer (no accounts, no roles).
- Set up: create a project, an ingest endpoint (copy its URL once), a destination, and link them.
- Debug: "did we receive it?", "what exactly was sent?", "why did the destination fail?"
- Recover: fix a destination URL, replay events, cancel pending deliveries.

**Glossary (as used in the code)**

| Term | Meaning |
|---|---|
| Project | Named container for ingest endpoints and destinations. |
| Ingest endpoint (`endpoint`) | A secret inbound URL `/ingest/{token}` belonging to a project. |
| Token | The secret part of the ingest URL. Shown once; only its hash is stored. |
| Destination | An outbound HTTP URL events are forwarded to, with timeout, max attempts, optional auth header. |
| Route (link) | Association endpoint → destination, within one project. |
| Event | One stored inbound request (body, redacted headers and query, source IP). |
| External event id | The provider's own id, read from the endpoint's `event_id_header`; used to deduplicate. |
| Duplicate | A request repeating a stored external event id; answered `200`, nothing stored. |
| Delivery | "Send this event to this destination". Also the job-queue row. |
| Attempt | One try at a delivery, with its outcome and the destination's response excerpt. |
| Dead letter | A delivery that will never be retried automatically. |
| Replay | A new delivery (`is_replay: true`) of a stored event, created by the operator. |
| Lease | Time window in which a worker owns a delivery it is processing. |
| Retention | Automatic deletion of old events and their deliveries and attempts. |

## 2. Runtime and integration facts for the frontend

**Base URLs (local Docker, `compose.yaml`)**

| Service | URL | Notes |
|---|---|---|
| API | `http://localhost:8000` | Bound to `127.0.0.1`. Docs at `/docs`, `/redoc`, schema at `/openapi.json`. |
| Worker metrics | `http://localhost:9100` | Prometheus text, no auth. Not for the UI. |
| httpbin (demo destination) | `http://localhost:8080` | Inside Docker the worker reaches it as `http://httpbin:8080`. |
| PostgreSQL | `127.0.0.1:${DB_HOST_PORT:-5432}` | Not for the UI. |

Production or deployed base URL, TLS and reverse proxy: **UNKNOWN** (checked `compose.yaml`,
`Dockerfile`, `docs/`; nothing defines a deployment).

**Prefix and versioning.** Admin routes are under `/api/v1`. `/health`, `/metrics` and
`/ingest/{token}` are at the root. App version `0.1.0`. No trailing slashes: `/api/v1/projects/`
answers `307` to the slash-less URL.

**CORS** (`app/main.py: create_app`)

> **A separate frontend is blocked by default.** `CORS_ORIGINS` is empty by default and in
> `.env.example`, and no origin is configured in the current local environment. Set
> `CORS_ORIGINS=http://localhost:<frontend-port>` (comma-separated for several).

| Aspect | Behaviour when `CORS_ORIGINS` is set |
|---|---|
| Origins | Exact match against the list. No trailing slash. |
| Methods | All. |
| Request headers | All (`Authorization`, `Content-Type`, `X-Request-ID` work). |
| Credentials | Not enabled (no cookies). Not needed with a Bearer header. |
| Exposed response headers | `X-Request-ID` only. `Content-Disposition` and `WWW-Authenticate` are not readable by JS. |
| Preflight rejection | `400 text/plain` "Disallowed CORS origin" (not problem+json). |
| Unhandled `500` | Carries **no CORS headers**: the browser reports a network error. |

**Content types**

| Direction | Type |
|---|---|
| Admin request bodies | `application/json` (send the header) |
| Success responses | `application/json` |
| Errors | `application/problem+json` |
| Raw event body | The sender's `Content-Type`, or `application/octet-stream` |
| `/metrics` | `text/plain; version=0.0.4` |
| Ingest request body | Anything |

**Timestamps.** ISO 8601, UTC, `Z` suffix, microsecond precision:
`2026-12-10T01:05:34.181380Z`. Query filters require an explicit offset (`Z`, or `+` encoded as
`%2B`).

**IDs.** UUID (v4) strings for every entity. Malformed id → `422`.

**Request id.** Every response has `X-Request-ID`. A client may send its own (1–64 chars of
`A-Za-z0-9._-`). Useful to show in error toasts.

**Environment variables** (`app/config.py: Settings`; names and defaults only)

| Variable | Controls | Default | UI relevance |
|---|---|---|---|
| `CORS_ORIGINS` | Allowed browser origins | empty | Required |
| `PUBLIC_BASE_URL` | Base of `ingest_url` | `http://localhost:8000` | Shown URL |
| `ADMIN_API_KEY` | Admin key (min 32 chars) | required | Login |
| `MAX_INGEST_BODY_BYTES` | Max inbound body | `1048576` | Largest payload to render |
| `RETENTION_DAYS` | Event lifetime; `0` = forever | `7` | Data disappears |
| `RETENTION_INTERVAL_SECONDS` | Sweep period | `3600` | |
| `RETENTION_BATCH_SIZE` | Events per delete batch | `500` | |
| `RETRY_BASE_DELAY_SECONDS` | First retry delay | `5` | Countdown |
| `RETRY_MAX_DELAY_SECONDS` | Delay cap | `900` | |
| `WORKER_POLL_INTERVAL_SECONDS` | Queue poll | `1` | Refresh rate |
| `WORKER_BATCH_SIZE` | Concurrent sends | `10` | |
| `LEASE_SECONDS` | Claim lifetime (min 45) | `60` | Stuck `processing` |
| `ALLOWED_DESTINATION_PORTS` | Allowed destination ports | `80,443,8080,8443` | Form validation |
| `ALLOW_PRIVATE_DESTINATIONS` | Allow private IPs (not in production) | `false` | Demo needs `true` |
| `SECRETS_ENCRYPTION_KEY` | Encrypts stored secrets | required | None |
| `DATABASE_URL`, `TEST_DATABASE_URL` | Database | required / unset | None |
| `HEALTH_DB_TIMEOUT_SECONDS` | `/health` DB timeout | `2` | None |
| `WORKER_METRICS_PORT` | Worker metrics port; `0` off | `9100` | None |
| `APP_ENV`, `LOG_LEVEL` | Environment, logging | `local`, `INFO` | None |

None of these values is exposed by the API.

## 3. Authentication and authorization

**Mechanism** (`app/auth.py: require_admin`): `Authorization: Bearer <ADMIN_API_KEY>`. One static
key, scheme name case-insensitive. No query-param form, no cookies, no sessions, no expiry, no users.

| Routes | Access |
|---|---|
| `/api/v1/**` | Admin key |
| `/metrics` | Admin key |
| `/health` | Public |
| `/ingest/{token}` | Token in the path (the admin key is not accepted instead) |
| `/openapi.json`, `/docs`, `/redoc` | Public |

**Missing or invalid key** → `401`, header `WWW-Authenticate: Bearer`, identical in every case:

```json
{"type":"about:blank","title":"Unauthorized","status":401,
 "detail":"Missing or invalid admin API key.","instance":"/api/v1/projects"}
```

**Login screen needs**

- One field: the API key (plus the API base URL if it is not fixed at build time).
- No login or "whoami" endpoint exists. Validate with `GET /api/v1/projects?limit=1`: `200` = valid,
  `401` = wrong key, network error = API down or CORS not configured.
- `GET /health` (public) tells whether the API and database are up before asking for the key.
- "Log out" is client-side only: discard the key.

## 4. Feature list

| # | Feature | Endpoints | Entities | UI implications | Source |
|---|---|---|---|---|---|
| F1 | **Projects**: group endpoints and destinations. | create, list, get, patch projects | Project | List, create/edit form. No delete. | `app/projects/` |
| F2 | **Ingest endpoints**: secret inbound URLs. | create, list, get, patch, revoke | IngestEndpoint | List with status badge, form, "copy once" dialog, enable/disable toggle, destructive "revoke". | `app/endpoints/` |
| F3 | **Signature verification**: require HMAC-SHA256 on an endpoint. | endpoint create/patch | IngestEndpoint | Write-only secret field, header name, "signed" indicator, remove-secret action. | `app/events/signatures.py`, `app/events/service.py` |
| F4 | **Deduplication** by provider event id. | endpoint create/patch; events list filter | IngestEndpoint, Event | Header name field; search by external id. | `app/events/dedup.py` |
| F5 | **Webhook capture**. | `POST /ingest/{token}` | Event, Delivery | Not a UI action (except an optional test sender). | `app/events/ingest.py` |
| F6 | **Event inspection**, with delivery status per event. | list, detail, raw body | Event, Delivery | Filterable list with a status badge, detail with headers, query, body viewer, download. | `app/events/` |
| F7 | **Destinations**. | create, list, get, patch | Destination | List, form, enable/disable, write-only auth header. No delete. | `app/destinations/` |
| F8 | **Routing**: link endpoints to destinations. | link, unlink, list linked | Route | Multi-select / chips on endpoint detail. | `app/destinations/service.py` |
| F9 | **Delivery monitoring**. | list, get, attempts | Delivery, DeliveryAttempt | Status badges, filters, attempt timeline, countdown to next attempt. | `app/deliveries/` |
| F10 | **Cancel a waiting delivery**. | `POST .../cancel` | Delivery | Button on `pending` / `retry_scheduled`. | `app/deliveries/service.py: cancel` |
| F11 | **Replay an event**. | `POST /events/{id}/replay` | Event, Delivery | "Replay" button with destination picker; "replay" tag. | `app/deliveries/service.py: replay` |
| F12 | **Health and metrics**. | `/health`, `/metrics` | none | Status indicator; two queue counters. | `app/health/`, `app/metrics/` |
| F13 | **Statistics**: totals and time series. | `/stats/overview`, `/stats/timeseries` | Event, Delivery, DeliveryAttempt | Dashboard: stat tiles, success rate, latency, events and deliveries over time. | `app/stats/` |

**Backend-only features and how they show up**

| Feature | What it does | Visible effect | Source |
|---|---|---|---|
| Delivery worker | Claims due deliveries, POSTs the stored body | `pending` → `processing` → result; new attempt rows | `app/worker/__main__.py`, `claim.py`, `sender.py` |
| Retries and backoff | Reschedules retryable failures | `retry_scheduled`, `next_attempt_at`, `attempt_count` | `app/worker/retry.py` |
| Lease recovery | Takes back deliveries whose worker died | Attempt `abandoned`, error `lease_expired` | `app/worker/claim.py: recover_expired` |
| Retention | Deletes events older than `RETENTION_DAYS` with no unfinished delivery | Events, deliveries and attempts vanish; their ids return `404` | `app/worker/retention.py` |
| URL safety (SSRF) | Validates destinations on save and before each attempt | `422` on the form; `url_rejected` / `dns_error` attempts | `app/url_safety.py` |
| Redaction | Strips sensitive headers and query values before storage | `[REDACTED]` values; truncated signature `abcdef12…` | `app/events/redaction.py` |

**What the destination receives** (useful for help text): `POST` with the original body and
`Content-Type`, `User-Agent: WebhookObservatory/0.1.0`, `Idempotency-Key` and
`X-Webhook-Observatory-Delivery-Id` (delivery id), `X-Webhook-Observatory-Event-Id`,
`X-Webhook-Observatory-Attempt`, plus the destination's auth header. The sender's headers and query
string are not forwarded.

## 5. Endpoints

**Total: 34 route entries** = 29 OpenAPI operations + 5 routes hidden from the schema. The two
statistics routes are numbered 33 and 34, so that the earlier numbers did not change.

| # | Method | Path | Auth | Purpose | Feature |
|---|---|---|---|---|---|
| 1 | GET | `/health` | no | API + DB health | F12 |
| 2 | GET | `/metrics` | key | Prometheus metrics | F12 |
| 3 | POST | `/ingest/{token}` | token | Receive a webhook | F5 |
| 4 | POST | `/api/v1/projects` | key | Create project | F1 |
| 5 | GET | `/api/v1/projects` | key | List projects | F1 |
| 6 | GET | `/api/v1/projects/{project_id}` | key | Get project | F1 |
| 7 | PATCH | `/api/v1/projects/{project_id}` | key | Update project | F1 |
| 8 | POST | `/api/v1/projects/{project_id}/endpoints` | key | Create endpoint | F2 |
| 9 | GET | `/api/v1/projects/{project_id}/endpoints` | key | List endpoints | F2 |
| 10 | GET | `/api/v1/endpoints/{endpoint_id}` | key | Get endpoint | F2 |
| 11 | PATCH | `/api/v1/endpoints/{endpoint_id}` | key | Update endpoint | F2–F4 |
| 12 | POST | `/api/v1/endpoints/{endpoint_id}/revoke` | key | Revoke endpoint | F2 |
| 13 | GET | `/api/v1/events` | key | List events | F6 |
| 14 | GET | `/api/v1/events/{event_id}` | key | Event detail | F6 |
| 15 | POST | `/api/v1/events/{event_id}/replay` | key | Replay event | F11 |
| 16 | GET | `/api/v1/events/{event_id}/body` | key | Raw body | F6 |
| 17 | POST | `/api/v1/projects/{project_id}/destinations` | key | Create destination | F7 |
| 18 | GET | `/api/v1/projects/{project_id}/destinations` | key | List destinations | F7 |
| 19 | GET | `/api/v1/destinations/{destination_id}` | key | Get destination | F7 |
| 20 | PATCH | `/api/v1/destinations/{destination_id}` | key | Update destination | F7 |
| 21 | GET | `/api/v1/endpoints/{endpoint_id}/destinations` | key | Linked destinations | F8 |
| 22 | PUT | `/api/v1/endpoints/{endpoint_id}/destinations/{destination_id}` | key | Link | F8 |
| 23 | DELETE | `/api/v1/endpoints/{endpoint_id}/destinations/{destination_id}` | key | Unlink | F8 |
| 24 | GET | `/api/v1/deliveries` | key | List deliveries | F9 |
| 25 | GET | `/api/v1/deliveries/{delivery_id}` | key | Get delivery | F9 |
| 26 | GET | `/api/v1/deliveries/{delivery_id}/attempts` | key | Attempt history | F9 |
| 27 | POST | `/api/v1/deliveries/{delivery_id}/cancel` | key | Cancel delivery | F10 |
| 33 | GET | `/api/v1/stats/overview` | key | Totals of a time window | F13 |
| 34 | GET | `/api/v1/stats/timeseries` | key | Counts per hour or day | F13 |
| 28 | DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT | `/ingest/{token}/{rest:path}` | no | Always `404` (prevents a redirect that would leak the token) | hidden |
| 29 | GET, HEAD | `/openapi.json` | no | Schema | hidden |
| 30 | GET, HEAD | `/docs` | no | Swagger UI | hidden |
| 31 | GET, HEAD | `/docs/oauth2-redirect` | no | Swagger helper | hidden |
| 32 | GET, HEAD | `/redoc` | no | ReDoc | hidden |

There are no websocket, SSE or static-file routes (Uvicorn runs with `--ws none`).

### Rules shared by many endpoints

**Errors common to every `/api/v1` route:** `401` (bad key), `422` (malformed id, query or body),
`500` (unexpected). Error shape in [section 10](#10-error-format). Individual entries list only the
others. A request body with unknown members is always `422`.

**Pagination (all list endpoints except attempts)** — `app/pagination.py`

- Query: `limit` (int, default `50`, 1–200), `cursor` (opaque string, optional).
- Response: `{"items": [...], "next_cursor": string | null}`.
- Newest first, ties by id. Forward only: **no total count, no page numbers, no previous cursor**.
- Invalid `cursor` or `limit` → `422` with `loc` `["query","cursor"]` / `["query","limit"]`.
- No sort options anywhere.

---

### 1. `GET /health`

- **Params / body:** none.
- **200:** `{"status":"ok"}`. **503:** problem, `detail: "The database is unavailable."`
- **Side effects:** none. Says nothing about the worker.
- **Source:** `app/health/router.py: health`

### 2. `GET /metrics`

- **Params / body:** none.
- **200:** Prometheus text (see [section 9](#9-metrics-aggregates-and-stats)). **401:** problem.
- If the database is down it still answers `200`, without the two queue gauges.

```text
webhook_events_received_total{result="accepted"} 12.0
webhook_deliveries_due 0.0
webhook_deliveries_dead_letter 3.0
```

- **Side effects:** none. **Source:** `app/metrics/router.py: metrics`, `service.py: render`

### 3. `POST /ingest/{token}`

- **Path:** `token` (string). **Query:** any (stored). **Body:** any bytes, any `Content-Type`, up to
  `MAX_INGEST_BODY_BYTES`.
- **202:** `{"event_id","status":"accepted","received_at"}`
- **200:** `{"event_id","status":"duplicate","received_at"}` (id and time of the stored event)
- **Errors:** `404` unknown, disabled or revoked token (indistinguishable) · `413` body too large ·
  `401` bad signature · `405` other method · `500` stored signature secret unreadable. `instance` is
  always `/ingest/[REDACTED]`.
- **Check order:** token → size → signature → duplicate.
- **Signature:** hex `HMAC-SHA256(secret, raw body)` in `signature_header`, optional `sha256=` prefix.

```http
POST /ingest/<token>          →  202 Accepted
{"type":"order.completed"}       {"event_id":"5d1a7c90-3b2e-4f41-9a86-0c7d2e8b4a12",
                                  "status":"accepted","received_at":"2026-12-10T14:01:07.220315Z"}
```

- **Side effects:** stores the event and, in the same transaction, one `pending` delivery per
  **active** linked destination.
- **Source:** `app/events/ingest.py: ingest`, `app/events/service.py: store_event`

### 4. `POST /api/v1/projects`

| Body field | Type | Required | Rules |
|---|---|---|---|
| `name` | string | yes | 1–120 chars, not unique, not trimmed |
| `description` | string \| null | no | no length limit |

- **201:** Project.

```json
// request
{"name":"Payments","description":"Provider webhooks"}
// 201
{"id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31","name":"Payments","description":"Provider webhooks",
 "created_at":"2026-12-10T13:55:02.101934Z","updated_at":"2026-12-10T13:55:02.101934Z"}
```

- **Side effects:** creates a row. **Source:** `app/projects/router.py: create_project`

### 5. `GET /api/v1/projects`

- **Query:** pagination only. **200:** page of Project. No filters.
- **Example:** `GET /api/v1/projects?limit=2` → see [section 12](#12-sample-data-for-mockups).
- **Source:** `app/projects/router.py: list_projects`

### 6. `GET /api/v1/projects/{project_id}`

- **200:** Project. **404:** `Project not found.`
- **Example:** `GET /api/v1/projects/1c8f4b2e-…` → same object as #4.
- **Source:** `app/projects/router.py: get_project`

### 7. `PATCH /api/v1/projects/{project_id}`

- **Body (all optional):** `name` (1–120, not null), `description` (string, or `null` to clear).
- **200:** Project. **404:** `Project not found.`

```json
{"description": null}      // → 200 Project with "description": null and a newer "updated_at"
```

- `updated_at` changes only if a value changes. Last write wins.
- **Source:** `app/projects/router.py: update_project`

### 8. `POST /api/v1/projects/{project_id}/endpoints`

| Body field | Type | Required | Rules |
|---|---|---|---|
| `name` | string | yes | 1–120 |
| `signature_secret` | string \| null | no | 1–255 chars, no control characters; enables verification |
| `signature_header` | string | no | HTTP token chars, 1–100, default `X-Signature` |
| `event_id_header` | string \| null | no | HTTP token chars, 1–100; not a sensitive name; must differ from `signature_header` (case-insensitive) |

"Sensitive" names: `authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `x-api-key`, or
containing `token`, `secret`, `password`, `passwd`, `api-key`, `apikey`, `session` (`_` read as `-`).

- **201:** Endpoint **plus `token` and `ingest_url`**, with `Cache-Control: no-store`.
  **404:** `Project not found.`

```json
// request
{"name":"orders","event_id_header":"X-Event-Id"}
// 201
{"id":"7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90","project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
 "name":"orders","token_prefix":"Ab3dE9xQ","status":"active","signature_header":"X-Signature",
 "has_signature_secret":false,"event_id_header":"X-Event-Id",
 "created_at":"2026-12-10T13:56:10.442018Z","updated_at":"2026-12-10T13:56:10.442018Z",
 "revoked_at":null,
 "token":"<ingest-token-shown-once>",
 "ingest_url":"http://localhost:8000/ingest/<ingest-token-shown-once>"}
```

- **Side effects:** the token cannot be retrieved again.
- **Source:** `app/endpoints/router.py: create_endpoint`, `schemas.py: EndpointCreate`

### 9. `GET /api/v1/projects/{project_id}/endpoints`

- **Query:** pagination. **200:** page of Endpoint, all statuses (revoked included). **404:** project.
- **Example:** `GET .../endpoints?limit=50` → `{"items":[Endpoint…],"next_cursor":null}`
- No status filter. **Source:** `app/endpoints/router.py: list_endpoints`

### 10. `GET /api/v1/endpoints/{endpoint_id}`

- **200:** Endpoint (no `token`, no `ingest_url`). **404:** `Endpoint not found.`
- **Example:** the #8 response without its last two members.
- **Source:** `app/endpoints/router.py: get_endpoint`

### 11. `PATCH /api/v1/endpoints/{endpoint_id}`

| Body field | Values | `null` means |
|---|---|---|
| `name` | 1–120 | `422` |
| `status` | `active` \| `disabled` | `422` |
| `signature_header` | header name | `422` |
| `signature_secret` | 1–255 chars | remove the secret |
| `event_id_header` | header name | stop deduplicating |

- Only members present are applied. Omit `signature_secret` to keep it.
- **200:** Endpoint. **404:** not found. **409:** `Endpoint is revoked and cannot be changed.`
  (any PATCH, even `{}`). **422:** also when the two header names would be equal.

```json
{"status":"disabled"}      // → 200 Endpoint with "status":"disabled"
```

- **Side effects:** applies to requests still being received. Disabling does **not** stop deliveries
  already queued.
- **Source:** `app/endpoints/router.py: update_endpoint`, `service.py: update`

### 12. `POST /api/v1/endpoints/{endpoint_id}/revoke`

- **Body:** none. **200:** Endpoint with `status:"revoked"` and `revoked_at`. **404:** not found.
- Idempotent. **Irreversible.**
- **Example:** → `{..., "status":"revoked","revoked_at":"2026-12-10T15:20:00.003121Z", ...}`
- **Side effects:** the ingest URL answers `404` from then on. Events, routes and queued deliveries
  remain.
- **Source:** `app/endpoints/router.py: revoke_endpoint`

### 13. `GET /api/v1/events`

| Query | Type | Meaning |
|---|---|---|
| `project_id` | UUID | events of a project |
| `endpoint_id` | UUID | events of an endpoint |
| `external_event_id` | string 1–255 | exact, case-sensitive |
| `delivery_status` | enum (single value) | `no_deliveries`, `failed`, `in_progress`, `succeeded`, `cancelled` (the event's `overall_status`) |
| `from` | ISO 8601 with offset | `received_at >= from` |
| `to` | ISO 8601 with offset | `received_at < to` |
| `limit`, `cursor` | | pagination |

- All optional, combined with AND. Unknown ids give an empty page, not `404`.
- **200:** page of EventSummary: metadata plus `delivery_summary` (no body, headers or query). The
  summary is computed in the same SQL statement, so a page costs one query at any size.
- **422:** e.g. `{"loc":["query","from"],"msg":"Input should have timezone info"}`
- **Example:** see [section 12](#12-sample-data-for-mockups).
- `delivery_status` reflects the state at the time of each request: while paging, an event can
  enter or leave the filtered list. A rare value on a large table is slower, because events are read
  newest first until the page is full.
- No filter by method, content type or text.
- **Source:** `app/events/router.py: list_events`, `service.py: list_page`

### 14. `GET /api/v1/events/{event_id}`

- **200:** EventDetail (summary, `delivery_summary` included, + `headers`, `query_params`, `body`,
  `body_base64`, `deliveries` oldest first). **404:** `Event not found.`
- Exactly one of `body` / `body_base64` is non-null; an empty body is `body: ""`.
- `deliveries` is not paginated (grows with replays).
- **Example:** see [section 12](#12-sample-data-for-mockups).
- **Source:** `app/events/router.py: get_event`, `service.py: get_detail`

### 15. `POST /api/v1/events/{event_id}/replay`

- **Body:** `{"destination_id": "<uuid>"}` (required, nothing else).
- **201:** Delivery (`status:"pending"`, `is_replay:true`, `attempt_count:0`).
- **Errors:** `404` `Event not found.` · `422` `loc ["body","destination_id"]`
  `Destination not found in the event's project.` · `409`
  `Destination is disabled and cannot receive new deliveries.`
- Destination must be active and in the event's project; **it need not be linked**. Works for events
  of disabled or revoked endpoints.
- **Not idempotent:** each call creates a delivery. Disable the button while the request is in flight.
- **Source:** `app/events/router.py: replay_event`, `app/deliveries/service.py: replay`

### 16. `GET /api/v1/events/{event_id}/body`

- **200:** raw bytes. Headers: stored `Content-Type` (or `application/octet-stream`),
  `Content-Disposition: attachment; filename="<event_id>.bin"`, `X-Content-Type-Options: nosniff`,
  `Content-Security-Policy: sandbox`. **404:** `Event not found.`
- Needs the `Authorization` header, so a plain `<a href>` will not work: fetch as a blob.
- **Example:** `200 application/json` → `{"type":"order.completed", …}`
- **Source:** `app/events/router.py: get_event_body`

### 17. `POST /api/v1/projects/{project_id}/destinations`

| Body field | Type | Required | Rules |
|---|---|---|---|
| `name` | string | yes | 1–120 |
| `url` | string | yes | 1–2048; see URL rules |
| `timeout_ms` | int | no | 1000–30000, default `10000` |
| `max_attempts` | int | no | 1–10, default `5` |
| `auth_header` | `{name, value}` \| null | no | `name`: HTTP token ≤100, not reserved; `value`: 1–4096, no control characters |

Reserved names: `Host`, `Content-Length`, `Content-Type`, `Transfer-Encoding`, `Connection`,
`User-Agent`, `Idempotency-Key`, `X-Webhook-Observatory-*`.

URL rules (`app/url_safety.py`): `http`/`https`; has a host; no user info, `#`, whitespace or control
characters; port in `ALLOWED_DESTINATION_PORTS`; host resolves and every address is public (unless
`ALLOW_PRIVATE_DESTINATIONS`). Failures are `422` with `loc ["body","url"]` and one of: `URL must be
at most 2048 characters` · `URL must not contain whitespace or control characters` · `URL is not
valid` · `URL scheme must be http or https` · `URL must have a host` · `URL must not contain user
info` · `URL must not contain a fragment` · `URL port is not allowed` · `host could not be resolved`
· `host resolves to a non-public address`.

- **201:** Destination. **404:** `Project not found.`
- Saving can take up to about 3 s (DNS lookup).

```json
// request
{"name":"Billing","url":"https://hooks.example.com/billing",
 "auth_header":{"name":"Authorization","value":"Bearer <secret>"}}
// 201
{"id":"b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570","project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
 "name":"Billing","url":"https://hooks.example.com/billing","status":"active","timeout_ms":10000,
 "max_attempts":5,"auth_header_name":"Authorization","has_auth_header":true,
 "created_at":"2026-12-10T13:57:31.009812Z","updated_at":"2026-12-10T13:57:31.009812Z"}
```

- **Side effects:** none beyond storing; no request is sent to the URL.
- **Source:** `app/destinations/router.py: create_destination`, `schemas.py: DestinationCreate`

### 18. `GET /api/v1/projects/{project_id}/destinations`

- **Query:** pagination. **200:** page of Destination, all statuses. **404:** project.
- **Example:** `{"items":[Destination…],"next_cursor":null}`
- **Source:** `app/destinations/router.py: list_destinations`

### 19. `GET /api/v1/destinations/{destination_id}`

- **200:** Destination (never the auth value). **404:** `Destination not found.`
- **Example:** the #17 response.
- **Source:** `app/destinations/router.py: get_destination`

### 20. `PATCH /api/v1/destinations/{destination_id}`

- **Body (all optional):** `name`, `url`, `status` (`active`/`disabled`), `timeout_ms`,
  `max_attempts` (none nullable), `auth_header` (object replaces name and value; `null` removes).
- **200:** Destination. **404:** not found. **422:** URL rules (re-checked whenever `url` is sent,
  so send it only when it changed).

```json
{"url":"https://hooks.example.com/billing/v2"}      // → 200 Destination
```

- **Side effects:** disabling **pauses** its waiting deliveries; enabling resumes them. A new URL,
  timeout or auth header applies to the next attempt of existing deliveries. A new `max_attempts`
  applies only to new deliveries.
- **Source:** `app/destinations/router.py: update_destination`, `service.py: update`

### 21. `GET /api/v1/endpoints/{endpoint_id}/destinations`

- **Query:** pagination. **200:** page of Destination, most recently **linked** first, all statuses.
  **404:** `Endpoint not found.`
- **Example:** `{"items":[Destination…],"next_cursor":null}`
- **Source:** `app/destinations/router.py: list_endpoint_destinations`

### 22. `PUT /api/v1/endpoints/{endpoint_id}/destinations/{destination_id}`

- **Body:** none. **204**, empty. Idempotent.
- **Errors:** `404` endpoint or destination · `409` `Endpoint is revoked and its routes cannot be
  changed.` · `422` `Endpoint and destination belong to different projects.` (`errors[].loc` is
  `["path","destination_id"]`).
- **Example:** `PUT .../destinations/b3f1c7a2-…` → `204`
- **Side effects:** affects only events received afterwards (no backfill).
- **Source:** `app/destinations/router.py: link_destination`

### 23. `DELETE /api/v1/endpoints/{endpoint_id}/destinations/{destination_id}`

- **Body:** none. **204**, empty, also when not linked.
- **Errors:** `404` · `409` revoked endpoint.
- **Example:** `DELETE .../destinations/b3f1c7a2-…` → `204`
- **Side effects:** already queued deliveries are still sent.
- **Source:** `app/destinations/router.py: unlink_destination`

### 24. `GET /api/v1/deliveries`

| Query | Type | Allowed values |
|---|---|---|
| `event_id` | UUID | |
| `destination_id` | UUID | |
| `status` | enum (single value) | `pending`, `processing`, `retry_scheduled`, `succeeded`, `dead_letter`, `cancelled` |
| `limit`, `cursor` | | pagination |

- **200:** page of Delivery, newest first by `created_at`. Unknown ids give an empty page.
- No filter by project, endpoint, date or `is_replay`.
- **Example:** `GET /api/v1/deliveries?status=dead_letter&limit=1` →
  `{"items":[Delivery],"next_cursor":"eyJ0Ijoi…"}`
- **Source:** `app/deliveries/router.py: list_deliveries`

### 25. `GET /api/v1/deliveries/{delivery_id}`

- **200:** Delivery. **404:** `Delivery not found.`
- **Example:** see [section 12](#12-sample-data-for-mockups).
- **Source:** `app/deliveries/router.py: get_delivery`

### 26. `GET /api/v1/deliveries/{delivery_id}/attempts`

- **200:** `{"items":[Attempt…]}` ordered by `attempt_number` ascending. **Not paginated** (≤10).
  **404:** `Delivery not found.`
- **Example:** see [section 12](#12-sample-data-for-mockups).
- **Source:** `app/deliveries/router.py: list_delivery_attempts`

### 27. `POST /api/v1/deliveries/{delivery_id}/cancel`

- **Body:** none. **200:** Delivery with `status:"cancelled"` (also if already cancelled).
- **404:** not found. **409:** `Delivery is <status> and cannot be cancelled.` for `processing`,
  `succeeded`, `dead_letter`.
- **Side effects:** it will never be attempted again.
- **Source:** `app/deliveries/router.py: cancel_delivery`

### 28–32. Hidden routes

`/ingest/{token}/{rest}` answers `404` problem for every listed method
(`app/events/ingest.py: below_ingest_url`). `/openapi.json`, `/docs`, `/docs/oauth2-redirect` and
`/redoc` are FastAPI defaults (`app/main.py`). None takes parameters the UI needs.

### 33. `GET /api/v1/stats/overview`

| Query | Type | Meaning |
|---|---|---|
| `from` | ISO 8601 with offset | window start, inclusive; default `to` − 24 h |
| `to` | ISO 8601 with offset | window end, exclusive; default now |
| `endpoint_id` | UUID | only this endpoint |
| `destination_id` | UUID | deliveries and attempts to this destination; events routed to it at least once |

- **200:** StatsOverview ([sample](#12-sample-data-for-mockups)). Unknown ids give zeros, not `404`.
- **422:** window inverted or empty (`loc ["query","to"]`), longer than 366 days
  (`["query","from"]`), malformed or naive timestamp.
- **Anchors:** events by `received_at`, deliveries by `created_at`, attempts by `started_at`.
  Deliveries are counted with their **current** status.
- **Side effects:** none.
- **Source:** `app/stats/router.py: get_overview`, `service.py: overview`

### 34. `GET /api/v1/stats/timeseries`

- **Query:** as #33, plus `bucket` = `hour` (default) or `day`.
- **200:** StatsTimeseries: buckets in ascending order, UTC-aligned, empty ones filled with zeros.
  The first and last bucket may cover only part of an hour or day.
- **422:** as #33, plus more than 744 buckets (`loc ["query","bucket"]`): 744 hours is 31 days.
- No attempts, retries, latency or success rate per bucket.
- **Source:** `app/stats/router.py: get_timeseries`, `service.py: timeseries`

## 6. Data model

```mermaid
erDiagram
    PROJECT ||--o{ INGEST_ENDPOINT : owns
    PROJECT ||--o{ DESTINATION : owns
    INGEST_ENDPOINT ||--o{ ENDPOINT_DESTINATION : "routes to"
    DESTINATION ||--o{ ENDPOINT_DESTINATION : "linked from"
    INGEST_ENDPOINT ||--o{ EVENT : receives
    EVENT ||--o{ DELIVERY : "forwarded as"
    DESTINATION ||--o{ DELIVERY : targets
    DELIVERY ||--o{ DELIVERY_ATTEMPT : "tried as"
```

In the tables below "API" marks how a field is exposed. Fields never exposed are listed in italics
for completeness. A request-body default is the value used when the member is omitted.

### Project — `app/projects/models.py`

| Field | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | UUID | no | generated | |
| `name` | string(120) | no | | Not unique |
| `description` | text | yes | null | Unbounded |
| `created_at`, `updated_at` | timestamp | no | now | `updated_at` moves only on real change |

### IngestEndpoint — `app/endpoints/models.py`

| Field | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id`, `project_id` | UUID | no | | |
| `name` | string(120) | no | | |
| `token_prefix` | string(8) | no | | First 8 token characters |
| `status` | `EndpointStatus` | no | `active` | `active`, `disabled`, `revoked` |
| `signature_header` | string(100) | no | `X-Signature` | |
| `has_signature_secret` | bool | no | false | **Derived** |
| `event_id_header` | string(100) | yes | null | null = no deduplication |
| `created_at`, `updated_at` | timestamp | no | now | |
| `revoked_at` | timestamp | yes | null | Set exactly when revoked |
| *`token_hash`, `signature_secret_encrypted`* | | | | *Never exposed* |

`token` and `ingest_url` exist only in the create response (derived, not stored).

### Destination — `app/destinations/models.py`

| Field | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id`, `project_id` | UUID | no | | `project_id` immutable |
| `name` | string(120) | no | | |
| `url` | text (≤2048) | no | | Returned in full, including any secret in its query string |
| `status` | `DestinationStatus` | no | `active` | `active`, `disabled` |
| `timeout_ms` | int | no | 10000 | 1000–30000 |
| `max_attempts` | int | no | 5 | 1–10 |
| `auth_header_name` | string(100) | yes | null | |
| `has_auth_header` | bool | no | false | **Derived** |
| `created_at`, `updated_at` | timestamp | no | now | |
| *`auth_header_value_encrypted`* | | | | *Never exposed* |

### EndpointDestination (route) — `app/destinations/models.py`

| Field | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `endpoint_id`, `destination_id` | UUID | no | | Composite primary key |
| `created_at` | timestamp | no | now | Orders the linked list; not exposed |

### Event — `app/events/models.py`, `schemas.py`

| Field | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id`, `endpoint_id` | UUID | no | | |
| `project_id` | UUID | no | | **Derived** from the endpoint |
| `external_event_id` | string(255) | yes | null | Unique per endpoint |
| `method` | string(10) | no | | Always `POST` for stored events |
| `content_type` | text | yes | null | Sender-supplied |
| `body_size` | int | no | | Bytes |
| `source_ip` | IP string | yes | null | TCP peer (a proxy or Docker gateway may appear) |
| `received_at` | timestamp | no | now | |
| `delivery_summary` | object | no | | **Derived**: `total`, `by_status` (all six delivery statuses), `overall_status` |
| `headers` | object string→string | no | | Detail only. Lower-case names; repeats joined with `, ` |
| `query_params` | object string→string[] | no | | Detail only |
| `body` | string | yes | | Detail only, **derived**: set when UTF-8 |
| `body_base64` | string | yes | | Detail only, **derived**: set otherwise |
| `deliveries` | Delivery[] | no | `[]` | Detail only |

### Delivery — `app/deliveries/models.py`

| Field | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id`, `event_id`, `destination_id` | UUID | no | | |
| `status` | `DeliveryStatus` | no | `pending` | See section 7 |
| `attempt_count` | int | no | 0 | Incremented when claimed |
| `max_attempts` | int | no | | Snapshot from the destination |
| `next_attempt_at` | timestamp | no | now | Meaningful only for `pending` and `retry_scheduled` |
| `lease_expires_at` | timestamp | yes | null | Non-null exactly when `processing` |
| `last_error_code` | string(80) | yes | null | Kept while the next attempt is in progress |
| `dead_letter_reason` | string(40) | yes | null | Non-null exactly when `dead_letter` |
| `is_replay` | bool | no | false | |
| `created_at`, `updated_at` | timestamp | no | now | |
| `completed_at` | timestamp | yes | null | Non-null exactly when terminal |

At most one non-replay delivery per (event, destination).

### DeliveryAttempt — `app/deliveries/models.py`

| Field | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id`, `delivery_id` | UUID | no | | |
| `attempt_number` | int | no | | From 1 |
| `outcome` | `AttemptOutcome` | no | `in_progress` | See below |
| `http_status` | int | yes | null | null when no response |
| `error_code` | string(80) | yes | null | See below |
| `error_message` | string(200) | yes | null | Fixed text per code |
| `response_excerpt` | text | yes | null | First 2048 bytes of the response |
| `started_at` | timestamp | no | now | |
| `finished_at` | timestamp | yes | null | null while `in_progress` |
| `duration_ms` | int | yes | null | null if no request was sent or abandoned |

### Enums and code values

| Name | Values |
|---|---|
| `EndpointStatus` | `active`, `disabled`, `revoked` |
| `DestinationStatus` | `active`, `disabled` |
| `DeliveryStatus` | `pending`, `processing`, `retry_scheduled`, `succeeded`, `dead_letter`, `cancelled` |
| `OverallDeliveryStatus` | `no_deliveries`, `failed`, `in_progress`, `succeeded`, `cancelled` |
| `AttemptOutcome` | `in_progress`, `success`, `retryable_error`, `permanent_error`, `abandoned` |
| Ingest response `status` | `accepted`, `duplicate` |
| Health `status` | `ok` |
| `dead_letter_reason` | `max_attempts_exhausted`, `non_retryable_response`, `destination_rejected`; legacy `retries_not_enabled` may exist on old rows |
| `error_code` | `http_<status>`, `timeout`, `connect_error`, `request_error`, `dns_error`, `url_rejected`, `auth_header_unreadable`, `lease_expired` |
| Ingest metric `result` | `accepted`, `duplicate`, `not_found`, `too_large`, `signature_rejected`, `error` |

`dead_letter_reason` and `error_code` are plain strings in OpenAPI: render unknown values safely.

### Potentially large fields

| Field | Limit |
|---|---|
| `body` | `MAX_INGEST_BODY_BYTES` (1 MiB); larger as JSON-escaped text |
| `body_base64` | about 1.4 MiB for a 1 MiB body |
| `headers`, `query_params`, `content_type` | No application limit; server limit **UNKNOWN** |
| `response_excerpt` | 2048 characters, silently truncated (no "truncated" flag) |
| `description` | Unbounded |
| `url` | 2048; auth `value` 4096 (write-only) |

## 7. States and lifecycles

### Delivery status

| From | To | Trigger |
|---|---|---|
| (new) | `pending` | Ingest, or replay |
| `pending`, `retry_scheduled` | `processing` | Worker claim (due, destination active) |
| `pending`, `retry_scheduled` | `cancelled` | Cancel endpoint |
| `processing` | `succeeded` | 2xx |
| `processing` | `retry_scheduled` | Retryable failure with attempts left, or lease expired with attempts left |
| `processing` | `dead_letter` | Permanent failure, or attempts exhausted (including by lease expiry) |

Terminal: `succeeded`, `dead_letter`, `cancelled`. "Retrying" a terminal delivery means replaying the
event, which creates a **new** delivery.

```mermaid
stateDiagram-v2
    [*] --> pending: ingest / replay
    pending --> processing: claimed
    retry_scheduled --> processing: claimed when due
    processing --> succeeded: 2xx
    processing --> retry_scheduled: retryable error or lease expired
    processing --> dead_letter: permanent error or attempts exhausted
    pending --> cancelled: cancel
    retry_scheduled --> cancelled: cancel
    succeeded --> [*]
    dead_letter --> [*]
    cancelled --> [*]
```

**Derived UI state "paused":** `status` is `pending` or `retry_scheduled` and the destination is
`disabled`. The API does not flag it, and `next_attempt_at` is then in the past.

### Event overall delivery status

Derived on each request from all deliveries of the event, replays included. The first match wins.

| Condition | `overall_status` |
|---|---|
| no deliveries | `no_deliveries` |
| any `dead_letter` | `failed` |
| any `pending`, `processing` or `retry_scheduled` | `in_progress` |
| any `succeeded` | `succeeded` |
| otherwise (all `cancelled`) | `cancelled` |

A dead-lettered event **stays `failed`** after a successful replay; `by_status.succeeded` shows the
recovery. A paused delivery counts as `in_progress`.

### Retry, backoff and timeouts

| Rule | Value |
|---|---|
| Max attempts | Per delivery, 1–10 (default 5) |
| Delay after attempt *n* | `min(900, 5 × 2^(n−1))` s, plus 0–20 % jitter |
| Default schedule | about 5, 10, 20, 40 s → dead letter in roughly 75–90 s |
| 10 attempts | 5, 10, 20, 40, 80, 160, 320, 640, 900 s |
| `Retry-After` | Honoured if longer than the backoff, capped at 900 s |
| Retryable | 408, 425, 429, 5xx, `timeout`, `connect_error`, `request_error`, `dns_error` |
| Permanent | Any other non-2xx (3xx included; redirects are not followed), `url_rejected`, `auth_header_unreadable` |
| Timeout | `timeout_ms` for the whole exchange; connect ≤ 5 s |
| Lease | 60 s, then recovered |

### Attempt outcome

```mermaid
stateDiagram-v2
    [*] --> in_progress: claim
    in_progress --> success
    in_progress --> retryable_error
    in_progress --> permanent_error
    in_progress --> abandoned: lease expired
    abandoned --> success: late result
    abandoned --> retryable_error: late result
    abandoned --> permanent_error: late result
```

A late result rewrites only the attempt row; the delivery keeps the state recovery gave it.

### Endpoint status

```mermaid
stateDiagram-v2
    [*] --> active: create
    active --> disabled: PATCH
    disabled --> active: PATCH
    active --> revoked: revoke
    disabled --> revoked: revoke
    revoked --> [*]
```

`revoked` is terminal. Neither `disabled` nor `revoked` stops queued deliveries.

### Destination status

```mermaid
stateDiagram-v2
    [*] --> active: create
    active --> disabled: PATCH
    disabled --> active: PATCH
```

No terminal state (there is no delete).

## 8. Real-time and freshness

There are **no websockets, SSE or long-polling**. The UI must poll.

| View | Poll | Suggested interval (inferred) |
|---|---|---|
| Delivery detail while not terminal | `GET /deliveries/{id}` and `/attempts` | 2 s; or wait until `next_attempt_at` |
| Event detail with open deliveries | `GET /events/{id}` | 2–3 s |
| Event list "live" | `GET /events?limit=50` (merge by id; `from=<newest>` also works) | 3–5 s |
| Delivery list / dead letters | `GET /deliveries?status=…` | 5–10 s |
| Health indicator | `GET /health` | 15–30 s |

How fast data changes:

- Events are visible as soon as the webhook gets `202`.
- The worker polls every 1 s, so a first attempt usually starts within about 1 s.
- A batch of up to 10 is sent concurrently and the next claim waits for **all** of them, so one slow
  destination can delay new work by up to about 35 s.
- Retention sweeps hourly; any open item may start returning `404`.
- Stop polling a delivery once it is terminal.

## 9. Metrics, aggregates and stats

**JSON statistics** (admin key): `/api/v1/stats/overview` and `/api/v1/stats/timeseries`
(section 5, #33 and #34), aggregated in PostgreSQL.

| Number | Definition |
|---|---|
| `events_received` | Events with `received_at` in the window |
| `deliveries.total`, `by_status` | Deliveries created in the window, by current status |
| `deliveries.success_rate` | `succeeded / (succeeded + dead_letter)`, 0–1, 4 decimals; `null` when neither exists |
| `attempts.total` | Attempts started in the window |
| `attempts.retries` | Those with `attempt_number` > 1 |
| `attempts.latency_ms` | `avg` and `p95` in milliseconds (1 decimal, `null` without samples) and `sample_count` |

Statistics cover only stored data: with the default retention of 7 days, a longer window shows
nothing older than that.

**`GET /metrics`** (Prometheus text, admin key) is unchanged and meant for monitoring, not the UI:

| Metric | Type | Labels | Meaning |
|---|---|---|---|
| `webhook_events_received_total` | counter | `result` | Ingest requests since API start |
| `webhook_ingest_duration_seconds` | histogram | none | Buckets 0.005 … 10 s |
| `webhook_deliveries_due` | gauge | none | Claimable right now |
| `webhook_deliveries_dead_letter` | gauge | none | Total dead letters stored |

The worker port (9100, no auth, no CORS) has `webhook_delivery_attempts_total{outcome}`,
`webhook_delivery_duration_seconds` and `webhook_events_deleted_total`. Because both processes share
the metric definitions, each also lists the other's counters at 0.

**Still not available:** per-endpoint or per-destination breakdown in one call (only one filter value
per request), top error codes, "last received".

## 10. Error format

RFC 9457, `Content-Type: application/problem+json`, modelled in `app/errors.py`. OpenAPI publishes
both schemas, so the frontend can generate them.

`ProblemDetail`: `type`, `title`, `status`, `detail`, `instance`, all required.

```json
{"type":"about:blank","title":"Not Found","status":404,
 "detail":"Project not found.","instance":"/api/v1/projects/00000000-0000-0000-0000-000000000000"}
```

`ValidationProblemDetail` adds `errors` (`loc`, `msg`):

```json
{"type":"about:blank","title":"Unprocessable Content","status":422,
 "detail":"The request failed validation.","instance":"/api/v1/projects",
 "errors":[{"loc":["query","limit"],"msg":"Input should be less than or equal to 200"}]}
```

- `loc[0]` is `body`, `query` or `path`; use the rest to attach the message to a form field.
  Nested example: `["body","auth_header","name"]`.
- `msg` comes from Pydantic and may start with `Value error, `. Do not match on its text.
- Submitted values are never echoed.
- `type` is always `about:blank`; there are **no custom error codes**. Branch on `status`.
- `detail` is not always the generic text on a `422`: the cross-project link has its own.
- `500`: `detail: "An unexpected error occurred."`

| Status | When | Declared in OpenAPI on |
|---|---|---|
| 401 | Bad admin key; bad ingest signature | every `/api/v1` operation, `/metrics`, ingest |
| 404 | Unknown id or route; inactive ingest token | operations with an id in the path, ingest |
| 405 | Wrong method | ingest |
| 409 | Revoked endpoint changes; replay to disabled destination; cancel not allowed | endpoint patch, link, unlink, replay, cancel |
| 413 | Ingest body too large | ingest |
| 422 | Validation; cross-project link | operations with input |
| 500 / 503 | Unexpected / database unavailable | all / `/health` |

## 11. Spec drift (OpenSpec vs code)

Requirement texts of the specs in `openspec/specs/` were compared with the code
(`structured-logging` by requirement titles only; it has no API surface). Individual scenarios and
archived change folders were not compared one by one. No active (unarchived) changes exist. The
three later changes were implemented from their specs, with scenarios covered by tests.

| Spec / change | What the spec says | What the code does | Impact on the UI |
|---|---|---|---|
| `destinations` — URL validation rule 4 (also `docs/security.md`) | Port must be 80, 443 **or** one of `ALLOWED_DESTINATION_PORTS` | Port must be in `ALLOWED_DESTINATION_PORTS` only (`url_safety.check_url_syntax`). Defaults include 80/443, so it differs only when overridden | Do not hard-code port rules; show the server's message |
| `error-responses` — every 4xx/5xx is problem+json | All errors | CORS preflight rejection is `400 text/plain` | Only affects misconfigured origins |
| `delivery-dispatch` — `retries_not_enabled` | Old rows keep it | No code writes or names it | Tolerate unknown reasons |
| `docs/api.md` (not a spec) — event list | The list of item members omits `external_event_id` | It is returned (stated further down the same file) | None if this inventory is followed |

No other behavioural differences were found. The `Purpose` of `deliveries` and `delivery-dispatch`
specs still says `TBD` (cosmetic).

## 12. Sample data for mockups

Fictitious values, shaped like real responses.

**Projects — one list response with pagination, exactly as returned**

```json
{
  "items": [
    {"id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31","name":"Payments","description":"Provider webhooks",
     "created_at":"2026-12-10T14:05:11.384120Z","updated_at":"2026-12-10T14:05:11.384120Z"},
    {"id":"5d1a7c90-3b2e-4f41-9a86-0c7d2e8b4a12","name":"Shop","description":null,
     "created_at":"2026-12-10T14:01:07.220315Z","updated_at":"2026-12-10T14:01:07.220315Z"}
  ],
  "next_cursor": "eyJ0IjoiMjAyNi0xMi0xMFQxNDowMTowNy4yMjAzMTUrMDA6MDAiLCJpIjoiNWQxYTdjOTAtM2IyZS00ZjQxLTlhODYtMGM3ZDJlOGI0YTEyIn0"
}
```

**Endpoints**

```json
[
 {"id":"7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90","project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  "name":"orders","token_prefix":"Ab3dE9xQ","status":"active","signature_header":"X-Signature",
  "has_signature_secret":true,"event_id_header":"X-Event-Id",
  "created_at":"2026-12-09T10:00:00.120000Z","updated_at":"2026-12-09T10:00:00.120000Z","revoked_at":null},
 {"id":"c94b1f60-2d7a-4a8e-b3c5-6e0f9d2a1b47","project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  "name":"refunds (sandbox)","token_prefix":"Qm7rT2wK","status":"disabled","signature_header":"X-Signature",
  "has_signature_secret":false,"event_id_header":null,
  "created_at":"2026-12-08T09:12:44.500100Z","updated_at":"2026-12-09T18:30:02.000410Z","revoked_at":null},
 {"id":"e1d70a35-8c42-4b19-9f2d-37a6c5b0e814","project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  "name":"legacy","token_prefix":"Xz9pLm4N","status":"revoked","signature_header":"X-Hub-Signature-256",
  "has_signature_secret":true,"event_id_header":null,
  "created_at":"2026-12-04T11:00:00.000900Z","updated_at":"2026-12-07T16:45:10.220000Z",
  "revoked_at":"2026-12-07T16:45:10.220000Z"}
]
```

**Destinations**

```json
[
 {"id":"b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570","project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  "name":"Billing","url":"https://hooks.example.com/billing","status":"active","timeout_ms":10000,
  "max_attempts":5,"auth_header_name":"Authorization","has_auth_header":true,
  "created_at":"2026-12-09T10:02:00.000000Z","updated_at":"2026-12-09T10:02:00.000000Z"},
 {"id":"48a6e0d9-1f73-4c2b-8e5a-9b2c7d4f6a15","project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
  "name":"Analytics","url":"https://collect.example.net/webhooks","status":"disabled","timeout_ms":3000,
  "max_attempts":3,"auth_header_name":null,"has_auth_header":false,
  "created_at":"2026-12-09T10:03:15.000000Z","updated_at":"2026-12-10T08:00:00.000000Z"}
]
```

**Event list items** (`GET /api/v1/events`)

```json
{"items":[
 {"id":"a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63","endpoint_id":"7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90",
  "project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31","external_event_id":"evt_1QF8aK2","method":"POST",
  "content_type":"application/json","body_size":444,"source_ip":"203.0.113.24",
  "received_at":"2026-12-10T14:10:00.123456Z",
  "delivery_summary":{"total":2,"by_status":{"pending":0,"processing":0,"retry_scheduled":0,
   "succeeded":1,"dead_letter":1,"cancelled":0},"overall_status":"failed"}},
 {"id":"29c5b8e0-4a1d-47f3-9b62-d8e3a0f1c574","endpoint_id":"7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90",
  "project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31","external_event_id":null,"method":"POST",
  "content_type":null,"body_size":0,"source_ip":null,"received_at":"2026-12-10T14:02:41.000210Z",
  "delivery_summary":{"total":2,"by_status":{"pending":1,"processing":0,"retry_scheduled":1,
   "succeeded":0,"dead_letter":0,"cancelled":0},"overall_status":"in_progress"}},
 {"id":"6fb0d417-9c85-4e2a-8d3f-1a7c4b9e2058","endpoint_id":"c94b1f60-2d7a-4a8e-b3c5-6e0f9d2a1b47",
  "project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31","external_event_id":null,"method":"POST",
  "content_type":"application/octet-stream","body_size":4,"source_ip":"198.51.100.7",
  "received_at":"2026-12-09T17:55:19.770031Z",
  "delivery_summary":{"total":2,"by_status":{"pending":0,"processing":1,"retry_scheduled":0,
   "succeeded":0,"dead_letter":0,"cancelled":1},"overall_status":"in_progress"}}
],"next_cursor":null}
```

A binary body is returned as `"body": null, "body_base64": "iVBORw=="`.

**Event detail with a large nested payload, headers and deliveries**

```json
{
 "id":"a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63",
 "endpoint_id":"7a2e9d14-0b5c-4f3a-9e61-4c8d1a7f2b90",
 "project_id":"1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31",
 "external_event_id":"evt_1QF8aK2","method":"POST","content_type":"application/json",
 "body_size":444,"source_ip":"203.0.113.24","received_at":"2026-12-10T14:10:00.123456Z",
 "headers":{
   "host":"hooks.example.org","user-agent":"ShopProvider-Webhooks/2.1","accept":"*/*",
   "content-type":"application/json","content-length":"444","x-event-id":"evt_1QF8aK2",
   "x-signature":"sha256=9…","authorization":"[REDACTED]","x-api-key":"[REDACTED]",
   "x-forwarded-for":"192.0.2.10, 10.0.0.2"
 },
 "query_params":{"source":["shop"],"tag":["a","b"],"access_token":["[REDACTED]"]},
 "body":"{\"id\":\"evt_1QF8aK2\",\"type\":\"order.completed\",\"livemode\":false,\"data\":{\"order\":{\"id\":\"ord_88213\",\"currency\":\"ARS\",\"total\":48250.75,\"customer\":{\"id\":\"cus_5531\",\"name\":\"Alex Example\",\"email\":\"alex@example.com\",\"address\":{\"city\":\"Córdoba\",\"country\":\"AR\"}},\"items\":[{\"sku\":\"KB-75\",\"qty\":1,\"unit_price\":42000.0,\"tags\":[\"hardware\",\"keyboard\"]},{\"sku\":\"CBL-USB-C\",\"qty\":2,\"unit_price\":3125.375,\"tags\":[]}],\"metadata\":{\"channel\":\"web\",\"coupon\":null}}}}",
 "body_base64":null,
 "delivery_summary":{"total":2,"by_status":{"pending":0,"processing":0,"retry_scheduled":0,
  "succeeded":1,"dead_letter":1,"cancelled":0},"overall_status":"failed"},
 "deliveries":[
  {"id":"d1000001-0000-4000-8000-000000000001","event_id":"a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63",
   "destination_id":"b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570","status":"dead_letter","attempt_count":5,
   "max_attempts":5,"next_attempt_at":"2026-12-10T14:11:21.900000Z","lease_expires_at":null,
   "last_error_code":"http_500","dead_letter_reason":"max_attempts_exhausted","is_replay":false,
   "created_at":"2026-12-10T14:10:00.123456Z","updated_at":"2026-12-10T14:11:22.100000Z",
   "completed_at":"2026-12-10T14:11:22.100000Z"},
  {"id":"d1000002-0000-4000-8000-000000000002","event_id":"a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63",
   "destination_id":"b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570","status":"succeeded","attempt_count":1,
   "max_attempts":5,"next_attempt_at":"2026-12-10T14:20:00.000000Z","lease_expires_at":null,
   "last_error_code":null,"dead_letter_reason":null,"is_replay":true,
   "created_at":"2026-12-10T14:20:00.000000Z","updated_at":"2026-12-10T14:20:00.480000Z",
   "completed_at":"2026-12-10T14:20:00.480000Z"}
 ]
}
```

**Deliveries in the other states**

```json
[
 {"id":"d1000003-0000-4000-8000-000000000003","event_id":"29c5b8e0-4a1d-47f3-9b62-d8e3a0f1c574",
  "destination_id":"b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570","status":"retry_scheduled","attempt_count":2,
  "max_attempts":5,"next_attempt_at":"2026-12-10T14:25:11.300000Z","lease_expires_at":null,
  "last_error_code":"timeout","dead_letter_reason":null,"is_replay":false,
  "created_at":"2026-12-10T14:24:40.000000Z","updated_at":"2026-12-10T14:25:00.500000Z","completed_at":null},
 {"id":"d1000004-0000-4000-8000-000000000004","event_id":"29c5b8e0-4a1d-47f3-9b62-d8e3a0f1c574",
  "destination_id":"48a6e0d9-1f73-4c2b-8e5a-9b2c7d4f6a15","status":"pending","attempt_count":0,
  "max_attempts":3,"next_attempt_at":"2026-12-10T07:59:00.000000Z","lease_expires_at":null,
  "last_error_code":null,"dead_letter_reason":null,"is_replay":false,
  "created_at":"2026-12-10T07:59:00.000000Z","updated_at":"2026-12-10T07:59:00.000000Z","completed_at":null},
 {"id":"d1000005-0000-4000-8000-000000000005","event_id":"6fb0d417-9c85-4e2a-8d3f-1a7c4b9e2058",
  "destination_id":"b3f1c7a2-9d48-4e05-a6b3-81c2f4d9e570","status":"processing","attempt_count":1,
  "max_attempts":5,"next_attempt_at":"2026-12-10T14:30:00.000000Z",
  "lease_expires_at":"2026-12-10T14:31:00.200000Z","last_error_code":null,"dead_letter_reason":null,
  "is_replay":false,"created_at":"2026-12-10T14:30:00.000000Z","updated_at":"2026-12-10T14:30:00.200000Z",
  "completed_at":null},
 {"id":"d1000006-0000-4000-8000-000000000006","event_id":"6fb0d417-9c85-4e2a-8d3f-1a7c4b9e2058",
  "destination_id":"48a6e0d9-1f73-4c2b-8e5a-9b2c7d4f6a15","status":"cancelled","attempt_count":0,
  "max_attempts":3,"next_attempt_at":"2026-12-09T17:55:19.770031Z","lease_expires_at":null,
  "last_error_code":null,"dead_letter_reason":null,"is_replay":false,
  "created_at":"2026-12-09T17:55:19.770031Z","updated_at":"2026-12-09T18:10:00.000000Z",
  "completed_at":"2026-12-09T18:10:00.000000Z"}
]
```

(The `pending` one is "paused": its destination is disabled.)

**Attempts** (`GET /api/v1/deliveries/{id}/attempts`)

```json
{"items":[
 {"id":"a1000001-0000-4000-8000-000000000001","delivery_id":"d1000001-0000-4000-8000-000000000001",
  "attempt_number":1,"outcome":"retryable_error","http_status":500,"error_code":"http_500",
  "error_message":"The destination answered with a retryable error status.",
  "response_excerpt":"{\"error\":\"database is locked\"}","started_at":"2026-12-10T14:10:00.500000Z",
  "finished_at":"2026-12-10T14:10:00.620000Z","duration_ms":118},
 {"id":"a1000002-0000-4000-8000-000000000002","delivery_id":"d1000001-0000-4000-8000-000000000001",
  "attempt_number":2,"outcome":"retryable_error","http_status":null,"error_code":"timeout",
  "error_message":"Request timed out.","response_excerpt":null,"started_at":"2026-12-10T14:10:07.000000Z",
  "finished_at":"2026-12-10T14:10:17.004000Z","duration_ms":10003},
 {"id":"a1000003-0000-4000-8000-000000000003","delivery_id":"d1000001-0000-4000-8000-000000000001",
  "attempt_number":3,"outcome":"abandoned","http_status":null,"error_code":"lease_expired",
  "error_message":"The worker did not report a result before its lease expired.","response_excerpt":null,
  "started_at":"2026-12-10T14:10:28.000000Z","finished_at":"2026-12-10T14:11:29.000000Z","duration_ms":null}
]}
```

Other attempt shapes: success (`http_status` 200, error fields null); permanent (`http_status` 404,
`error_code` `http_404`, `error_message` "The destination answered with a non-retryable status.");
rejected URL (`http_status` and `duration_ms` null, `error_code` `url_rejected`, `error_message`
"Destination URL rejected: non_public_address."); still running (`outcome` `in_progress`,
`finished_at` null).

**Statistics overview** (`GET /api/v1/stats/overview`)

```json
{"from":"2026-12-09T15:00:00Z","to":"2026-12-10T15:00:00Z","events_received":128,
 "deliveries":{"total":240,"by_status":{"pending":3,"processing":1,"retry_scheduled":4,
   "succeeded":221,"dead_letter":9,"cancelled":2},"success_rate":0.9609},
 "attempts":{"total":287,"retries":51,
   "latency_ms":{"avg":182.4,"p95":941.0,"sample_count":284}}}
```

**Statistics time series** (`GET /api/v1/stats/timeseries?bucket=hour`, 3 hours shown)

```json
{"from":"2026-12-10T12:00:00Z","to":"2026-12-10T15:00:00Z","bucket":"hour","buckets":[
 {"start":"2026-12-10T12:00:00Z","events_received":4,"deliveries":{"total":8,"by_status":
  {"pending":0,"processing":0,"retry_scheduled":0,"succeeded":8,"dead_letter":0,"cancelled":0}}},
 {"start":"2026-12-10T13:00:00Z","events_received":0,"deliveries":{"total":0,"by_status":
  {"pending":0,"processing":0,"retry_scheduled":0,"succeeded":0,"dead_letter":0,"cancelled":0}}},
 {"start":"2026-12-10T14:00:00Z","events_received":6,"deliveries":{"total":12,"by_status":
  {"pending":1,"processing":1,"retry_scheduled":2,"succeeded":6,"dead_letter":2,"cancelled":0}}}
]}
```

## 13. Gaps and limitations for the frontend

Suggestions only; nothing was implemented.

**Blockers to fix before or during frontend work**

| # | Gap | Suggested minimal change |
|---|---|---|
| G1 | CORS is off by default and unset locally | Set `CORS_ORIGINS` to the frontend origin (configuration only) |

**Closed since the first version** (the numbers of the other gaps are unchanged): G2, `httpx` is now
a runtime dependency (the `runtime` image was not rebuilt to check it); G3, OpenAPI error schemas;
G4, statistics; G5, delivery status in the event list.

**Missing capabilities**

| # | What is missing | Suggested endpoint or change |
|---|---|---|
| G6 | Deliveries cannot be filtered by project, endpoint, date, replay or several statuses | Extra query params on `GET /deliveries` |
| G7 | Deliveries and events carry only ids (no endpoint or destination names, no event data) | Embed `destination_name`, `endpoint_name` |
| G8 | No reverse route lookup | `GET /destinations/{id}/endpoints` |
| G9 | No delete for projects, endpoints, destinations, events | `DELETE` or archive |
| G10 | No search in body or headers; no filter by method or content type | `GET /events?q=` |
| G11 | No total counts, no backward pagination | Optional `total`, or keep infinite scroll |
| G12 | No live updates | SSE stream, e.g. `GET /api/v1/stream` |
| G13 | Server settings not exposed (retention days, body limit, retry schedule, allowed ports) | `GET /api/v1/config` |
| G14 | No "retry now" and no bulk replay or cancel; a replay does not reference the original delivery | `POST /deliveries/{id}/retry`, bulk replay, `replayed_from` |
| G15 | Ingest URL cannot be shown again and the token cannot be rotated | `POST /endpoints/{id}/rotate-token` |
| G16 | No way to send a test webhook or ping a destination | `POST /endpoints/{id}/test`, `POST /destinations/{id}/test` |
| G17 | Worker liveness not visible (only `due` growing) | Worker status in `/health` or `/config` |
| G18 | No login or verify endpoint; one static key with full access, held in the browser | `GET /api/v1/me`; later, short-lived sessions |
| G19 | Unhandled `500` has no CORS headers | Wrap errors inside the CORS layer |
| G20 | `Content-Disposition` not readable by JS | Add to `expose_headers` (the filename is `<event_id>.bin`) |
| G21 | Data disappears after 7 days by default, with no warning field | Expose `expires_at` or the retention setting |

## 14. Suggested screens (inferred)

| Screen | Purpose and data | Actions | Endpoints | New backend work? |
|---|---|---|---|---|
| Connect | Enter API URL and key; health | Validate, save | `/health`, `GET /projects?limit=1` | No (G1 config) |
| Projects | List | Create, edit | projects | No |
| Project overview | Tabs: endpoints, destinations, events | Create | endpoints, destinations, `events?project_id` | No (statistics have no project filter) |
| Endpoint detail | Status, signature, dedup, linked destinations, recent events | Edit, enable/disable, revoke, link/unlink | endpoint, routes, `events?endpoint_id` | No |
| "Copy your URL" dialog | `ingest_url`, `token` once | Copy, curl snippet | create response | No |
| Destination detail | Config, auth-header presence, its deliveries | Edit, enable/disable | destination, `deliveries?destination_id` | Linked endpoints need G8 |
| Events | Table with a status badge per row; filters (project, endpoint, date, external id, delivery status) | Open, load more | `GET /events` | No |
| Event detail | Headers, query, body viewer, deliveries | Download, replay | event, body, replay, destinations list | No |
| Deliveries | Table with status tabs; dead-letter queue | Cancel, open, replay | `deliveries`, cancel, replay | Bulk needs G14 |
| Delivery detail | Status, countdown, attempt timeline with response excerpts | Cancel, replay | delivery, attempts, event, destination | No |
| Dashboard | Health, events and deliveries over time, status totals, success rate, retries, latency | Change window and bucket; filter by endpoint or destination | `/health`, `stats/overview`, `stats/timeseries` | No (per-project totals would need a new filter) |

## 15. Open questions

1. Where will the frontend run (dev origin and production), so `CORS_ORIGINS` can be set?
2. Is storing the admin key in the browser acceptable, and where (memory, session or local storage)?
3. Should the API URL be fixed at build time or typed by the user?
4. Which default window and bucket should the dashboard use (the API defaults to 24 h by hour)?
5. How should a `failed` event with a successful replay look (it stays `failed`)?
6. Is the `due` queue depth from `/metrics` worth parsing, as the statistics do not include it?
7. Should the UI offer a "send test webhook" tool, given it only works while the token is in memory?
8. How should the UI communicate retention (default 7 days), since the value is not exposed?
9. Is polling enough, or is live streaming (G12) a requirement?
10. UI language and theme requirements: **UNKNOWN** (nothing in the repository covers them).

**Marked UNKNOWN in this document:** deployment/production base URL and TLS (section 2); server
limit on header and query size (section 6); UI language and theme (question 10).
