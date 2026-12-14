# event-detail Specification

## Purpose
TBD - created by archiving change event-detail. Update Purpose after archive.
## Requirements
### Requirement: Event id validation and loading
The `/events/:id` route SHALL render the Event detail screen (lazily loaded) instead of the placeholder.
- When `:id` is not a valid UUID, the screen SHALL show a not-found state stating that the id is not a valid event
  id, with a link back to Events, and SHALL NOT send any request.
- Otherwise it SHALL load `GET /api/v1/events/{id}` through a TanStack query keyed by `queryKeys.events.detail(id)`.
- The breadcrumbs SHALL keep the existing "Events / <short id>" form.

#### Scenario: Valid id
- **WHEN** a connected user opens `/events/a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63`
- **THEN** one `GET /api/v1/events/a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63` is sent and the detail renders

#### Scenario: Malformed id
- **WHEN** the user opens `/events/not-a-uuid`
- **THEN** a not-found state about an invalid event id is shown with a link to `/events`, and no event request is sent

### Requirement: Event header
The header SHALL show the following, followed by a primary **Replay** button that opens the Replay dialog:
- the event id as an `IdChip` (first 8 characters in monospace, full id in a tooltip, a copy button)
- the `StatusBadge` of kind `event` for `delivery_summary.overall_status`
- the `RecoveredMarker` for the summary

The Replay button SHALL be available whatever the rollup, endpoint or destination status (replay works for events of
disabled or revoked endpoints).

#### Scenario: Recovered failed event
- **WHEN** the §12 detail `a80f3c21…` renders (`failed`, dead_letter 1, succeeded 1)
- **THEN** the header shows `a80f3c21`, the "Failed" badge, "replayed OK" and an enabled "Replay" button

#### Scenario: Copy full id
- **WHEN** the user activates the id copy button
- **THEN** the clipboard contains the full event id

### Requirement: Event meta grid
A `MetaGrid` under the header SHALL show, in this order:
- **Endpoint**: the resolved endpoint name linking to `/endpoints/<endpoint_id>`, followed by the resolved project
  name linking to `/projects/<project_id>`
- **Received**: a `Timestamp`
- **Method**
- **Content type**
- **Size**: `formatBytes`
- **Source IP**
- **External id**

Names SHALL fall back to the short id while the index is loading or when the id is unknown. Technical values SHALL be
monospace. A null content type, source IP or external id SHALL show `—`.

#### Scenario: Resolved names
- **WHEN** the name index maps the endpoint to `shop-orders` and the project to `shop-prod`
- **THEN** the Endpoint cell shows `shop-orders` and `shop-prod` as links to their detail routes

#### Scenario: Nullable fields and fallback
- **WHEN** the event has no content type, source IP or external id, and its endpoint is not in the index
- **THEN** those cells show `—` and the endpoint cell shows the endpoint's first 8 characters

### Requirement: Detail tabs with URL state
The screen SHALL show a tab set with **Body**, **Headers** and **Query**, built on the shadcn `Tabs` primitive.
- The tabs SHALL be keyboard navigable (arrow keys, visible focus).
- The active tab SHALL be stored in the `tab` search parameter (`body` by default; unknown values fall back to
  `body`). Changing tabs SHALL replace the history entry, not push a new one.
- The Raw, Copy and Download controls SHALL appear only while the Body tab is active.

#### Scenario: Deep link to headers
- **WHEN** the user opens `/events/<id>?tab=headers`
- **THEN** the Headers tab is selected and the Body controls are not shown

#### Scenario: Switching tabs
- **WHEN** the user selects the Query tab
- **THEN** the URL becomes `?tab=query` without adding a history entry

### Requirement: Headers and Query tabs
- The Headers tab SHALL render `headers` with `KeyValueTable` (lower-case names as received, monospace), with
  "No headers" when empty.
- The Query tab SHALL render `query_params` with `KeyValueTable`, one row per value of a multi-value key, with
  "No query parameters" when empty.
- `[REDACTED]` values SHALL be shown through the redacted style, never hidden or removed.

#### Scenario: Redacted header
- **WHEN** the Headers tab renders the §12 headers
- **THEN** `authorization` and `x-api-key` show the faint italic `[REDACTED]` marker and the other values are shown as is

#### Scenario: Multi-value query
- **WHEN** the Query tab renders `{ "tag": ["a","b"], "access_token": ["[REDACTED]"] }`
- **THEN** two `tag` rows show `a` and `b`, and `access_token` shows the redacted marker

### Requirement: Deliveries panel
A section card titled "Deliveries · oldest first" SHALL list `deliveries` in the order the API returns them (oldest
first). Each row SHALL show:
- the destination name (resolved, short-id fallback) and a `ReplayTag` when `is_replay`
- a `StatusBadge` of kind `delivery` with `deliveryDisplayStatus(delivery, destination)`, where the destination comes
  from the cached index, so a `pending` or `retry_scheduled` delivery to a disabled destination shows **Paused**
- attempts as `attempt_count / max_attempts`
- `last_error_code` as an `ErrorCodeChip`, or `—`, rendering unknown codes as is
- a timing cell, chosen in this order:
  1. a `Countdown` with the prefix "retry in" (or "due in" for `pending`) when `hasCountdown` is true
  2. "paused" for a paused delivery
  3. "in progress" for `processing`
  4. otherwise the `completed_at` `Timestamp`

A footer SHALL read "Replays create a new delivery; originals are kept." With no deliveries, the panel SHALL show an
empty state explaining that no destination was linked when the event arrived, and pointing to Replay.

#### Scenario: Paused delivery
- **WHEN** a `pending` delivery's destination is `disabled` in the index
- **THEN** its row shows the "Paused — destination disabled" badge, the text "paused" and no countdown

#### Scenario: Retry scheduled
- **WHEN** a delivery is `retry_scheduled` with `next_attempt_at` 18 s ahead and `last_error_code` `timeout`
- **THEN** its row shows the "Retry scheduled" badge, the `timeout` chip and a live "retry in 18s" countdown

#### Scenario: Replay row
- **WHEN** the §12 detail renders
- **THEN** the second row shows the replay tag, the "Succeeded" badge, `1 / 5` and the completion time

#### Scenario: No deliveries
- **WHEN** `deliveries` is empty
- **THEN** the panel shows the empty state and no rows

### Requirement: Delivery row navigation
Each delivery row SHALL be one keyboard-reachable control with a visible focus ring, labelled with the destination and
status. Activating it SHALL open that delivery in the delivery side sheet over the event detail, which stays mounted
with its tab and scroll position. The panel SHALL take the open behaviour as a callback and SHALL NOT know about the
sheet.

#### Scenario: Open a delivery
- **WHEN** the user focuses the first delivery row and presses Enter
- **THEN** the sheet opens with delivery `d1000001-0000-4000-8000-000000000001`, the path is still `/events/<event id>`,
  and the URL has `delivery=d1000001-0000-4000-8000-000000000001`

### Requirement: Polling while deliveries are open
The detail query SHALL refetch about every 2 s while at least one delivery has status `pending`, `processing` or
`retry_scheduled`, and while the shell's Live toggle is on.
- Polling SHALL stop when every delivery is terminal (`succeeded`, `dead_letter`, `cancelled`) or there are none.
- Polling SHALL stop while Live is off, on a 404, and while the browser tab is hidden.
- The decision SHALL use the delivery statuses, not `overall_status`, because a `failed` event can have an open
  replay.
- The screen SHALL report each successful update to the Live context ("updated Ns ago").

#### Scenario: Open replay on a failed event
- **WHEN** the rollup is `failed` and one delivery is `pending`
- **THEN** the event is refetched about every 2 s

#### Scenario: All terminal
- **WHEN** a refetch returns only `succeeded` and `dead_letter` deliveries
- **THEN** no further requests for the event are sent

#### Scenario: Live off
- **WHEN** the user turns Live off while a delivery is open
- **THEN** polling stops, and resumes when Live is turned back on

### Requirement: Event detail states
- While the first load is pending, the screen SHALL show skeletons for the header, meta grid, tabs and deliveries
  panel.
- A 404 SHALL show `NotFoundState` for the event ("This event no longer exists; it may have been removed by
  retention") with a link to Events. This applies on the first load, and also when a later poll or refetch returns
  404; the 404 takes precedence over previously loaded data.
- Any other error on the first load SHALL show `ErrorState` with the problem `detail`, the request id (copyable) and a
  Retry action. Network errors also raise the existing global banner.
- An error on a background refetch other than 404 SHALL keep the loaded data on screen.

#### Scenario: Removed by retention
- **WHEN** `GET /api/v1/events/{id}` returns 404
- **THEN** the retention not-found state is shown with a link to `/events`

#### Scenario: Swept while open
- **WHEN** the detail is shown and a poll returns 404
- **THEN** the screen switches to the retention not-found state and polling stops

#### Scenario: Server error
- **WHEN** the first load returns 500 with `X-Request-ID: req-9`
- **THEN** the error state shows the detail and `req-9`, and Retry refetches the event

#### Scenario: Poll failure keeps data
- **WHEN** a background poll fails with 500
- **THEN** the loaded detail stays visible

