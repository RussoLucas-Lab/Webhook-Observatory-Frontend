# destination-detail Specification

## Purpose
A destination's screen: loading it, its header, enabling and disabling it, and what it receives.
## Requirements
### Requirement: Destination loading and not found
The screen at `/destinations/<id>` SHALL load the destination with `GET /api/v1/destinations/<id>`, with a skeleton until it
arrives.
- An id that is not a UUID SHALL show "Destination not found" without any request for it.
- A 404 SHALL show "Destination not found" with a link to Projects, also when older data is cached. The text SHALL NOT mention
  retention.
- Another failure without data SHALL show the detail, the request id and Retry.

Its deliveries SHALL NOT be requested before the destination has loaded. The destination SHALL NOT be polled, and SHALL be
requested each time the screen is opened.

#### Scenario: Unknown destination
- **WHEN** the API answers 404
- **THEN** "Destination not found" and a link to `/projects` are shown, and no request for deliveries is sent

#### Scenario: Malformed id
- **WHEN** a connected user opens `/destinations/abc`
- **THEN** "Destination not found" is shown and no request contains `abc`

#### Scenario: Server error
- **WHEN** the API answers 500 and then the user activates Retry
- **THEN** the destination is requested again

#### Scenario: Live on
- **WHEN** Live is on and the user stays on the screen
- **THEN** the destination is requested once

### Requirement: Destination header
The header SHALL show the destination's name as the page's heading, its status with `StatusBadge`, and a switch labelled
"Enabled".

#### Scenario: Disabled sample
- **WHEN** the destination "Analytics" of EXPLORE §12 is shown
- **THEN** the heading is "Analytics", the badge reads "Disabled" and the switch is off

### Requirement: Disabling a destination
Turning the switch off SHALL open a confirmation that names the destination and says that:
- its waiting deliveries are paused until it is enabled again
- a delivery that is being sent now still finishes
- events received meanwhile create no delivery to it, and none is created later

Confirming SHALL send one `PATCH /api/v1/destinations/<id>` with only `{"status":"disabled"}`. The switch SHALL stay on until the
API answers. Dismissing SHALL send nothing and return the focus to the switch. A failure SHALL be shown in the dialog, with the
switch still on.

While the destination is disabled, a banner SHALL say that waiting deliveries are paused and that new events create none to it.

#### Scenario: Confirmed
- **WHEN** the user turns the switch off and confirms, and the API answers 200
- **THEN** one PATCH with `{"status":"disabled"}` was sent, the badge reads "Disabled", and the banner is shown

#### Scenario: Dismissed
- **WHEN** the user dismisses the confirmation
- **THEN** no request is sent, the switch is on and has the focus

#### Scenario: Waiting deliveries
- **WHEN** the destination is disabled while the deliveries block shows one that is `retry_scheduled`
- **THEN** that row shows the "Paused — destination disabled" badge without waiting for a poll

#### Scenario: Failure
- **WHEN** the PATCH answers 500 with request id `req-5`
- **THEN** the dialog shows the detail and `req-5`, and the switch is on

### Requirement: Enabling a destination
Turning the switch on SHALL send one PATCH with only `{"status":"active"}`, without a confirmation. The switch SHALL change when
the API answers, and SHALL NOT be usable while the request runs. A failure SHALL leave it off, with a toast.

#### Scenario: Enable
- **WHEN** the user turns the switch on and the API answers 200
- **THEN** one PATCH with `{"status":"active"}` was sent, the badge reads "Active", and the banner is gone

#### Scenario: Unsaved changes
- **WHEN** the form has a changed timeout that isn't saved, and the user enables the destination
- **THEN** the body has only `status`, and the typed timeout is still in the form

### Requirement: Help about what is received
The screen SHALL say what the destination receives: a `POST` with the original body and content type, `Idempotency-Key` with the
delivery's id, the `X-Webhook-Observatory-Delivery-Id`, `X-Webhook-Observatory-Event-Id` and `X-Webhook-Observatory-Attempt` headers,
and the auth header if one is set. It SHALL also say that the sender's other headers and the query string aren't forwarded, and
that redirects aren't followed.

#### Scenario: With an auth header
- **WHEN** the destination has the auth header `Authorization`
- **THEN** the help lists `Authorization` among the headers, without its value

#### Scenario: Without an auth header
- **WHEN** the destination has none
- **THEN** the help lists only the headers of the system

