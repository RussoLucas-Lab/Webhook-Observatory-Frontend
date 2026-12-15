# endpoint-detail Specification

## Purpose
One endpoint's screen: loading it, its header, the enable switch, the masked ingest URL and its recent events.
## Requirements
### Requirement: Endpoint loading and not found
The screen at `/endpoints/<id>` SHALL load the endpoint with `GET /api/v1/endpoints/<id>`, with a skeleton until it arrives.
- An id that is not a UUID SHALL show "Endpoint not found" without any request for it.
- A 404 SHALL show "Endpoint not found" with a link to Projects, also when older data is cached. The text SHALL NOT mention
  retention.
- Another failure without data SHALL show the detail, the request id and Retry.

Linked destinations and events SHALL NOT be requested before the endpoint has loaded. The endpoint and its links SHALL NOT be
polled, and SHALL be requested each time the screen is opened.

#### Scenario: Unknown endpoint
- **WHEN** the API answers 404
- **THEN** "Endpoint not found" and a link to `/projects` are shown, and no request for its destinations or events is sent

#### Scenario: Malformed id
- **WHEN** a connected user opens `/endpoints/abc`
- **THEN** "Endpoint not found" is shown and no request contains `abc`

#### Scenario: Live on
- **WHEN** Live is on and the user stays on the screen
- **THEN** the endpoint and its destinations are requested once

### Requirement: Endpoint header
The header SHALL show the endpoint's name as the page's heading and its status with `StatusBadge`. Unless the endpoint is revoked,
it SHALL also have the enable switch and "Revoke".

#### Scenario: Active endpoint
- **WHEN** the endpoint "orders" of EXPLORE §12 is shown
- **THEN** the heading is "orders", the badge reads "Active" and the switch is on

### Requirement: Enable and disable
The switch, labelled "Enabled", SHALL send `PATCH /api/v1/endpoints/<id>` with only `{"status":"disabled"}` or
`{"status":"active"}`. It SHALL change when the API answers, and SHALL NOT be usable while the request
runs, but it SHALL keep the focus. A failure SHALL leave it as it was, with a toast.

While the endpoint is disabled, a banner SHALL say that its ingest URL answers 404, and that deliveries already queued are still
sent.

#### Scenario: Disable
- **WHEN** the user turns the switch off and the API answers 200
- **THEN** one PATCH with `{"status":"disabled"}` was sent, the badge reads "Disabled", and the banner is shown

#### Scenario: Pending
- **WHEN** the PATCH has not been answered
- **THEN** the switch is still on and can't be used

#### Scenario: Failure
- **WHEN** the PATCH answers 500 with request id `req-5`
- **THEN** the switch is on, and a toast shows the detail and `req-5`

#### Scenario: Focus stays
- **WHEN** the user turns the switch off with the keyboard
- **THEN** the switch has the focus while the request runs and after the answer

### Requirement: Masked ingest URL
The screen SHALL show the ingest URL only as `…/ingest/<token_prefix>••••`, in monospace, and say that the full URL was shown once
at creation and can't be recovered. It SHALL NOT show a base URL, because the API doesn't provide it, and SHALL NOT offer to copy
or reveal the URL.

#### Scenario: Masked
- **WHEN** the endpoint's `token_prefix` is `Ab3dE9xQ`
- **THEN** the card shows `…/ingest/Ab3dE9xQ••••` and has no copy button

### Requirement: Recent events
The screen SHALL show the endpoint's 10 newest events, from `GET /api/v1/events?endpoint_id=<id>&limit=10`, with: received time
linking to the event, delivery status with the recovered marker, external id, and size. "All events" SHALL link to
`/events?endpoint_id=<id>`. The link to the event SHALL be the only focus stop of its row, and focusing it SHALL show the absolute
UTC time.

It SHALL poll at the Live interval while Live is on and the browser tab is visible, and report its updates to the Live context.
Without events it SHALL say that they appear when a webhook is sent to the ingest URL. A failed first load SHALL show the
detail, the request id and Retry inside the block, with the rest of the screen still usable. A failed poll SHALL keep the rows.

#### Scenario: New event
- **WHEN** Live is on and a webhook arrives
- **THEN** its event appears on top without user action

#### Scenario: Live off
- **WHEN** the user turns Live off
- **THEN** no more events requests are sent

#### Scenario: Events fail
- **WHEN** the events request answers 500
- **THEN** the block shows the error with Retry, and the switch and the cards still work

#### Scenario: One focus stop per row
- **WHEN** the user moves through the recent events with Tab
- **THEN** each row takes one Tab, and Enter opens its event

