# destination-deliveries Specification

## Purpose
The deliveries to one destination on its screen: status tabs, the delivery sheet and updates.
## Requirements
### Requirement: Deliveries to the destination
The destination's screen SHALL show a block "Deliveries to <name>" with the 10 newest deliveries, from
`GET /api/v1/deliveries?destination_id=<id>&limit=10`, as a table with column headers:
- **Status:** a `StatusBadge` with the display status, so a waiting delivery of a disabled destination shows Paused
- **Event:** its short id in monospace, linking to the event, with the replay tag when `is_replay`
- **Tries:** `attempt_count / max_attempts`
- **Last error:** the code as received, or "—"
- **Created:** relative, with UTC in a tooltip

The block SHALL NOT show totals or row actions. "All deliveries" SHALL link to `/deliveries?destination_id=<id>`, with the `status`
of the selected tab.

#### Scenario: Paused
- **WHEN** the destination is disabled and one of its deliveries is `pending`
- **THEN** its row shows the "Paused — destination disabled" badge

#### Scenario: All deliveries
- **WHEN** the Dead letter tab is selected
- **THEN** "All deliveries" leads to `/deliveries` with the destination's id and `status=dead_letter`

### Requirement: Status tabs of the destination
The block SHALL have the same seven status tabs as the Deliveries list, with the same labels, order, keyboard behaviour and
dead-letter count, here for this destination. The selected tab SHALL be `status` in the URL, and an absent or unknown value SHALL
select All. Changing tab SHALL replace the history entry, keep the other parameters, and request `GET /api/v1/deliveries` with that
`status`. Rows of the previous tab SHALL NOT be shown meanwhile.

#### Scenario: Select a tab
- **WHEN** the user selects Dead letter
- **THEN** the URL has `status=dead_letter`, and the request has that status, the destination and `limit=10`

#### Scenario: Deep link
- **WHEN** a connected user opens `/destinations/<id>?status=retry_scheduled`
- **THEN** the Retry scheduled tab is selected and the first deliveries request has that status

#### Scenario: Own cache entry
- **WHEN** the dashboard has just loaded its 5 latest dead letters of the same destination, and the user opens its Dead letter tab
- **THEN** up to 10 deliveries are shown, from a request with `limit=10`

### Requirement: Opening a delivery of the destination
Each row SHALL have one main control, labelled with the delivery's short id and its status, that covers the row and opens the
delivery sheet over the page. The event link SHALL keep its own behaviour.

#### Scenario: Open with the keyboard
- **WHEN** the user focuses a row's main control and presses Enter
- **THEN** the sheet opens with that delivery, and the URL has `delivery=<id>` and the selected `status`

#### Scenario: Cancelled from the sheet
- **WHEN** Live is off and the user cancels the delivery in the sheet
- **THEN** the block is requested again and no longer shows it as waiting

### Requirement: Updates and states of the block
The block SHALL poll at the Live interval while Live is on and the browser tab is visible, and report its updates to the Live
context.
- **Loading:** skeleton rows, with the tabs usable.
- **Empty:** in All, "No deliveries yet", saying that they are created when an event reaches an endpoint linked to this
  destination. In another tab, a message that names the status.
- **First load failed:** the detail, the request id and Retry inside the block, with the rest of the screen still usable.
- **Poll failed:** the rows stay.

#### Scenario: Live off
- **WHEN** the user turns Live off
- **THEN** no more deliveries requests are sent until the user acts

#### Scenario: Deliveries fail
- **WHEN** the deliveries request answers 500
- **THEN** the block shows the error with Retry, and the form can still be saved

#### Scenario: Empty tab
- **WHEN** the Dead letter tab has no deliveries
- **THEN** "No dead letters" is shown

