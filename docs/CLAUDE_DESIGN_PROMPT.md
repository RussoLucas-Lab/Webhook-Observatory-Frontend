# Webhook Observatory — UI design brief

Design the web UI for **Webhook Observatory**, a self-hosted developer tool that receives webhooks, stores them byte for byte, and forwards them to configured HTTP destinations with retries. The backend API is finished. The attached `EXPLORE_RESULT.md` is the full API inventory (endpoints, data shapes, states, sample data). Treat it as the source of truth for fields and behaviour, and use its sample data (section 12) in the mockups instead of lorem ipsum.

## 1. Product in one paragraph

External services send webhooks to secret ingest URLs. Each accepted request becomes an **event**. For every destination linked to the endpoint that received it, the system creates a **delivery**, and a background worker sends it. Each try is an **attempt**. Failures are retried with exponential backoff, and a delivery that can't succeed ends as **dead letter**. The operator can inspect everything, cancel waiting deliveries and **replay** any event to a destination.

**Domain hierarchy:** Project → Ingest endpoints + Destinations (linked many-to-many within the project) → Events → Deliveries → Attempts.

## 2. User and jobs to be done

A single operator, usually a backend developer. There are no accounts or roles: access is one admin API key. They come to the tool to:

1. **Debug:** "Did we receive it? What exactly was sent? Why did the destination fail?"
2. **Recover:** fix a destination, replay events, cancel stuck deliveries, watch retries happen.
3. **Set up:** create a project, an endpoint (copy its secret URL once), a destination, and link them.
4. **Monitor:** a quick health read: volume, success rate, failures, queue.

Optimise for **debugging and recovery first**. Setup happens rarely.

## 3. Design direction

- **Dark theme only.** No light mode or theme toggle.
- **Dense developer tool:** compact tables, tight vertical rhythm, small but readable type (13–14 px base), restrained colour. Colour is reserved for **status and meaning**, not decoration. Neutral near-black surfaces with subtle borders, a single accent colour, crisp typography. It should feel like a serious professional tool for engineers, not a marketing dashboard.
- **Monospace** for anything technical: IDs, URLs, header names and values, JSON, HTTP status codes, error codes, durations.
- Desktop first (1280 px and up). It must not break at tablet width; mobile is not a goal.
- UI copy in **English**, concise and technical.

## 4. Implementation constraints (so the design maps cleanly to code)

- React + TypeScript, **Tailwind CSS + shadcn/ui**, lucide icons. Use shadcn primitives where they fit: Table, Tabs, Dialog, Sheet, Badge, Button, Input, Select, Command, Tooltip, Toast, Skeleton, DropdownMenu, Switch, Alert.
- Express colours and spacing as **design tokens** (CSS variables in shadcn style), including a dedicated set of status tokens.
- Charts: simple and flat (Recharts-compatible), using the same status tokens.
- Data is refreshed by **polling** (no websockets). Lists use **cursor pagination**: "Load more" or infinite scroll, with **no total counts and no page numbers**.

## 5. Status system (design this first)

Every status needs a badge style (colour + icon + label) that is consistent everywhere: tables, detail headers, timelines, chart series.

| Entity | Values | Notes |
|---|---|---|
| Delivery `status` | `pending`, `processing`, `retry_scheduled`, `succeeded`, `dead_letter`, `cancelled` | `processing` should feel "live" (subtle animation). `retry_scheduled` shows a countdown to `next_attempt_at`. `dead_letter` is the most prominent failure state. |
| Derived **paused** | a `pending`/`retry_scheduled` delivery whose destination is `disabled` | Not an API value; the UI derives it. Needs its own visual treatment ("Paused — destination disabled"). |
| Attempt `outcome` | `in_progress`, `success`, `retryable_error`, `permanent_error`, `abandoned` | Used in the attempt timeline. |
| Endpoint `status` | `active`, `disabled`, `revoked` | `revoked` is terminal and irreversible. |
| Destination `status` | `active`, `disabled` | |
| Event `overall_status` | `succeeded`, `in_progress`, `failed`, `cancelled`, `no_deliveries` | Rolled-up status per event (`delivery_summary.overall_status`). An event **stays `failed`** after a successful replay: when `by_status.dead_letter > 0` and `by_status.succeeded > 0`, show `failed` with a secondary "recovered" marker (e.g. small check + "replayed OK"). A paused delivery counts as `in_progress`. |

Also style: `is_replay` (a small "replay" tag), `[REDACTED]` header and query values (muted, clearly intentional), HTTP status codes (2xx / 4xx / 5xx colouring), and `error_code` values (`http_500`, `timeout`, `dns_error`, …) as mono chips. Unknown codes must render safely.

## 6. Information architecture

**App shell:** a collapsible left sidebar with **Dashboard, Events, Deliveries, Projects**. Top bar with:
- breadcrumbs
- an API health indicator (from `/health`, polled)
- a "Live" toggle for auto-refresh, with a subtle "updated Xs ago"
- a settings/disconnect menu

Endpoints and destinations live **inside a project**, matching the API.

## 7. Screens

For each screen, design the default state with realistic data, plus loading (skeletons), empty and error states.

### 7.1 Connect
- Fields: **API base URL** (prefilled `http://localhost:8000`) and **Admin API key** (password field with reveal). Checkbox "Remember on this device".
- Shows API health before connecting.
- Distinct error messages for:
  - invalid key (401)
  - API unreachable *or* CORS not configured (network error; include a hint about `CORS_ORIGINS`)
- First-run feel: calm and minimal, product name and a one-line description.

### 7.2 Dashboard
Data comes from `GET /stats/overview` and `GET /stats/timeseries` (shapes in section 10).
- Controls:
  - time window **1h / 24h (default) / 7d**; data is retained for 7 days by default
  - bucket **hour (default) / day**
  - an optional filter by **one endpoint *or* one destination**; there is no project filter in the stats API
- KPI row (from overview):
  - events received
  - success rate (`deliveries.success_rate`, which can be `null` → show "—")
  - dead letters in the window (`by_status.dead_letter`)
  - open deliveries (`pending + processing + retry_scheduled`)
  - retries (`attempts.retries` / `attempts.total`)
  - latency avg and p95 (ms; `null` → "—"), with `sample_count` shown subtly
- Main chart: deliveries per bucket, **stacked by status**, plus events received as a line or thin bars. Empty buckets arrive as zeros. The first and last buckets may be partial, so mark them subtly (e.g. hatched or lighter).
- "Needs attention" panel: latest dead-letter deliveries (`GET /deliveries?status=dead_letter`): destination, event, last error code, time. Each links to delivery detail.
- Note: deliveries are counted by their **current** status and anchored to their creation time, so numbers for recent buckets change while retries happen.

### 7.3 Events (list)
- Dense table columns:
  - received time (relative, absolute UTC in a tooltip)
  - **delivery status** (`overall_status` badge plus a compact segmented bar or "2/3" from `delivery_summary.by_status`)
  - endpoint name
  - external event id (mono, may be empty)
  - content type
  - body size (human readable)
  - source IP
- Filters bar: project, endpoint, date range, external event id (exact match), delivery status (one `overall_status` value). Active filters as removable chips. A quick "Failed" preset is the most useful shortcut.
- When "Live" is on, new rows slide in at the top with a brief highlight.
- "Load more" at the bottom. No totals.
- Row click → Event detail.

### 7.4 Event detail
- Header: short event id (copy full), endpoint → project breadcrumb, received time, method, content type, size, source IP, external id, overall delivery status. Primary action **Replay**.
- Tabs:
  - **Body:** pretty-printed, syntax-highlighted JSON with a raw toggle, copy and **Download**. A binary body (`body_base64`) shows a "Binary content (N bytes)" placeholder with download. An empty body has its own empty state. Bodies can be up to 1 MiB, so design for long content (virtualised or collapsible JSON tree).
  - **Headers:** key/value table, lower-case names, mono, `[REDACTED]` styled.
  - **Query:** key → list of values.
- **Deliveries panel** (one row per delivery, oldest first; replays included and tagged):
  - columns: destination name, status badge, attempts `n / max`, last error code, next attempt countdown or completion time
  - row click opens Delivery detail (side sheet)
- **Replay dialog:** pick a destination from the project's active destinations (linked ones first; disabled ones shown but not selectable). Note that each replay creates a new delivery. Disable the submit button while the request is in flight.
- An event can disappear due to retention: design a "This event no longer exists (it may have been removed by retention)" 404 state.

### 7.5 Deliveries (list)
- Status tabs: **All, Pending, Processing, Retry scheduled, Succeeded, Dead letter, Cancelled**. Dead letter is the "queue to fix" and deserves emphasis (count badge if available).
- Filters: destination, event id.
- Columns:
  - status
  - destination
  - event (short id, link)
  - attempts `n / max`
  - last error code
  - next attempt (countdown) or completed at
  - created
  - replay tag
- Row actions: **Cancel** (only for `pending` / `retry_scheduled`), **Replay event**, open.

### 7.6 Delivery detail (side sheet from lists, also usable as a full page)
- Header: status badge, destination, event link, attempts `n / max`, created/completed, `dead_letter_reason` in human words, a **paused banner** when derived, and a live countdown while `retry_scheduled`.
- **Attempt timeline** (vertical, numbered), one item per attempt:
  - outcome badge, HTTP status, duration (ms), `error_message`
  - started → finished times
  - collapsible **response excerpt** (mono, labelled "first 2 KB of response")
  - `in_progress` attempts animate
  - `abandoned` attempts explain "worker lease expired"
- Footer explaining the retry schedule in plain words, e.g. "Next retry in 18s · backoff 5s → 10s → 20s → 40s".
- Actions: Cancel (when allowed; a 409 shows the server message), Replay event.

### 7.7 Projects (list)
- Simple dense list: name, description, created. A "New project" dialog (name, optional description). No delete.

### 7.8 Project detail
- Header with name, description and inline edit.
- Tabs: **Endpoints**, **Destinations**, **Events** (pre-filtered).
- Endpoints table: name, status, token prefix (`Ab3dE9xQ••••`), signed (yes/no), dedup header, created.
- Destinations table: name, URL (mono, truncated), status, timeout, max attempts, auth header (name, or "none"), created.

### 7.9 Create endpoint → "Copy your ingest URL" (one-time)
- Form fields:
  - name
  - optional signature secret (write-only)
  - signature header (default `X-Signature`)
  - optional event-id header for deduplication, with helper text
- After creation, a **blocking dialog**: full ingest URL and token with copy buttons and a ready-to-copy `curl` example. A strong warning that the token **will never be shown again**. The dialog closes only after an explicit "I've copied it".

### 7.10 Endpoint detail
- Status with **Enable/Disable** switch, and a **Revoke** danger action (confirm by typing the endpoint name; explain that it's irreversible and the URL will return 404).
- Ingest URL shown only as `…/ingest/Ab3dE9xQ••••`, with a note that the full URL was shown once at creation.
- **Signature verification** card: signed yes/no, header name, actions to set/replace or remove the secret (secret is write-only).
- **Deduplication** card: event-id header or "off".
- **Linked destinations:** chips/list with add (combobox of the project's destinations) and remove. Help text: links affect only future events.
- Recent events for this endpoint (compact table, link to Events filtered).
- Revoked state: read-only, with a clear banner.

### 7.11 Destination detail / form
- Fields:
  - name
  - URL (mono)
  - timeout (ms, 1000–30000)
  - max attempts (1–10)
  - optional auth header (name + write-only value; existing value shown as "•••• set")
- Saving can take ~3 s (server-side DNS check): show a pending state. URL validation errors come from the server; show them inline under the field.
- Disable switch with a warning: waiting deliveries will be **paused** until re-enabled.
- Deliveries to this destination (compact table with status tabs).
- Help text: what the destination receives (original body and content type plus `Idempotency-Key`, `X-Webhook-Observatory-*` headers).

## 8. Cross-cutting patterns

- **IDs:** show the first 8 characters in mono with a copy button; full id in a tooltip.
- **Timestamps:** relative ("2m ago") with absolute UTC on hover; live countdowns for future times.
- **Errors:** the API returns RFC 9457 problem+json. Show `detail` in toasts or inline. Validation errors map to form fields via `loc`. Every error toast includes a copyable **Request ID** (`X-Request-ID`).
- **Global states:**
  - 401 anywhere → back to Connect with "Session key rejected"
  - network failure → a non-blocking banner "API unreachable"
  - 404 after retention → explained
- **Empty states:** first run guides through *create project → create endpoint → create destination → link them*. Lists with filters say "No events match these filters" with a clear-filters action.
- **Destructive actions** (revoke, cancel, disable destination) use confirmation dialogs that explain the consequence.
- **Names instead of IDs:** deliveries and events reference `endpoint_id` / `destination_id`; the UI resolves and shows names (fall back to the short id).

## 9. Out of scope for v1 (don't design)

Light theme, i18n, user accounts or roles, deleting anything, full-text search in bodies, bulk actions, token rotation, a "send test webhook" tool, live streaming, mobile layouts.

## 10. Shapes for the newer API features (final)

Full samples are in section 12 of `EXPLORE_RESULT.md`.

```json
// In every event of GET /api/v1/events and in event detail
"delivery_summary": {
  "total": 2,
  "by_status": {"pending":0,"processing":0,"retry_scheduled":0,"succeeded":1,"dead_letter":1,"cancelled":0},
  "overall_status": "failed"   // no_deliveries | failed | in_progress | succeeded | cancelled
}

// GET /api/v1/stats/overview?from&to[&endpoint_id|&destination_id]   (default: last 24 h)
{"from":"2026-12-09T15:00:00Z","to":"2026-12-10T15:00:00Z","events_received":128,
 "deliveries":{"total":240,"by_status":{"pending":3,"processing":1,"retry_scheduled":4,
   "succeeded":221,"dead_letter":9,"cancelled":2},"success_rate":0.9609},     // success_rate may be null
 "attempts":{"total":287,"retries":51,
   "latency_ms":{"avg":182.4,"p95":941.0,"sample_count":284}}}                // avg/p95 may be null

// GET /api/v1/stats/timeseries?from&to&bucket=hour|day   (max 744 buckets)
{"from":"2026-12-10T12:00:00Z","to":"2026-12-10T15:00:00Z","bucket":"hour","buckets":[
 {"start":"2026-12-10T12:00:00Z","events_received":4,"deliveries":{"total":8,"by_status":
  {"pending":0,"processing":0,"retry_scheduled":0,"succeeded":8,"dead_letter":0,"cancelled":0}}}]}
```

## 11. What I want from you, in this order

1. **Foundations:** colour tokens (surfaces, borders, text, accent) and the **status token set**, type scale (sans + mono), spacing for a dense layout, and the badge set for every status in section 5.
2. **App shell** with sidebar and top bar.
3. **Events list** and **Event detail** (the core debugging flow).
4. **Delivery detail** with the attempt timeline, and the **Deliveries list** with status tabs.
5. **Dashboard.**
6. **Connect**, **Projects**, **Project detail**, **Endpoint detail** with the one-time URL dialog, **Destination detail/form**.

Keep components reusable (status badge, id chip, timestamp, JSON viewer, key/value table, filter bar, attempt timeline) so they can become a shadcn-based component library.
