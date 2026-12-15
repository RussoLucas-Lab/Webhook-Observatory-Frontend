## MODIFIED Requirements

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
