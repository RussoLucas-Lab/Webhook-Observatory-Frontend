# dashboard-attention Specification

## Purpose
The dashboard's list of the latest dead letters, which leads to the deliveries that need fixing.
## Requirements
### Requirement: Latest dead letters
The "Needs attention" panel SHALL list the 5 newest dead letters from `GET /api/v1/deliveries?status=dead_letter&limit=5`,
newest first, with the `destination_id` when a destination is selected. Each row SHALL show the status badge, the
destination's name (short id when unresolved), the event's short id as a link to the event, the last error code (or "—"),
and the creation time. Unknown error codes SHALL be shown as they are.

"View all" SHALL link to `/deliveries?status=dead_letter`, with the `destination_id` when one is selected.

#### Scenario: Destination filter
- **WHEN** a destination is selected
- **THEN** the request and the "View all" link both have its `destination_id`

#### Scenario: Window does not apply
- **WHEN** the user changes the window
- **THEN** the list is the same and is not requested again because of it

### Requirement: Endpoint filter
The API can't filter deliveries by endpoint. With an endpoint selected, the panel SHALL NOT request or show dead letters.
It SHALL say that deliveries can't be filtered by endpoint, and link to
`/events?endpoint_id=<id>&delivery_status=failed`.

#### Scenario: Endpoint selected
- **WHEN** the user selects an endpoint
- **THEN** no dead-letter list is requested, no delivery is listed, and the link opens that endpoint's failed events

### Requirement: Window count
The panel's header SHALL show the overview's dead-letter count with the window it covers, for example `9 · 24h`, and an
accessible text that spells it out. It SHALL be hidden at zero, while loading, while previous data is shown, and on error.

#### Scenario: Count
- **WHEN** the window is 24h and the overview reports 9 dead letters
- **THEN** the header shows `9 · 24h`

#### Scenario: Older dead letters only
- **WHEN** the window has no dead letters but the list has older ones
- **THEN** the list is shown without a count

### Requirement: Opening a dead letter
Activating a row SHALL open the delivery sheet over the dashboard and keep the other parameters. The event link SHALL open
the event and not the sheet. Rows SHALL be reachable and usable with the keyboard.

#### Scenario: Keyboard
- **WHEN** a row's main control has the focus on `/dashboard?window=7d` and the user presses Enter
- **THEN** the sheet opens, and the URL keeps `window` and gains `delivery`

### Requirement: Dead letters polling
While Live is on and the browser tab is visible, the list SHALL be polled at the shared Live interval. A replay or a
cancel made in the app SHALL refresh it, also with Live off.

#### Scenario: New dead letter
- **WHEN** Live is on and a poll returns a new dead letter
- **THEN** it appears first, and at most 5 rows are shown

#### Scenario: Live off
- **WHEN** Live is off
- **THEN** the list is not polled

### Requirement: Attention states
The panel SHALL load and fail on its own: skeleton rows while loading, "No dead letters" when the list is empty, and
`ErrorState` with the problem's `detail`, the request id and Retry when the first request fails. A failed poll SHALL keep
the rows and show no error.

#### Scenario: Nothing to fix
- **WHEN** the list is empty
- **THEN** "No dead letters" is shown

#### Scenario: Only the list fails
- **WHEN** the deliveries request answers 500 and the statistics succeed
- **THEN** the panel shows the error with Retry, and the KPIs and the chart are shown

