# delivery-row-actions Specification

## Purpose
TBD - created by archiving change deliveries-list. Update Purpose after archive.
## Requirements
### Requirement: Row action availability
Each row of the Deliveries list SHALL offer **Replay** for every status, and **Cancel** only when the delivery is
`pending` or `retry_scheduled`, paused deliveries included. Their accessible names SHALL identify the row: the
destination for Cancel, the event for Replay. They SHALL be visible without hovering.

#### Scenario: Visibility per status
- **WHEN** the list shows one delivery of each of the six statuses
- **THEN** every row has Replay, and only the `pending` and `retry_scheduled` rows have Cancel

### Requirement: Cancel from a row
Cancel SHALL open the existing cancel confirmation for that delivery, with the same texts, request and error handling as
in the delivery detail. While it is open:
- it SHALL follow the delivery's current status, requested from the API
- it SHALL stay open if the row leaves the list

After a successful cancel, the row SHALL show "Cancelled" in the All tab and leave any other status tab where it was
listed, without waiting for a poll, also while Live is off.

#### Scenario: Cancelled in the All tab
- **WHEN** the user confirms the cancel of a `retry_scheduled` row and the API answers 200
- **THEN** the dialog closes, a success toast is shown, the row shows "Cancelled", and it no longer offers Cancel

#### Scenario: Cancelled in a status tab
- **WHEN** the same happens in the Retry scheduled tab with Live off
- **THEN** the row leaves the list

#### Scenario: Claimed while confirming
- **WHEN** the confirmation is open in the Retry scheduled tab and the worker claims the delivery
- **THEN** the row leaves the list, the dialog stays open and says that the delivery is now processing, and "Cancel
  delivery" is disabled

### Requirement: Replay from a row
Replay SHALL load the delivery's event and open the existing Replay dialog with the delivery's destination preselected, as
in the delivery detail.
- The event SHALL NOT be requested before Replay is activated.
- While an event loads, the activated button SHALL show a busy state and no other Replay SHALL start.
- If the event answers 404, an error toast SHALL show the problem's detail and request id, and the lists SHALL be
  refreshed. Any other failure SHALL show an error toast and make Replay available again.
- After a successful replay the list SHALL be refreshed, so the new delivery appears where it matches the tab and filters.

#### Scenario: Replay a dead letter
- **WHEN** the user activates Replay on a dead letter to the active destination `Billing`
- **THEN** the event is loaded and the dialog opens with `Billing` selected

#### Scenario: Event removed by retention
- **WHEN** the event answers 404 with request id `req-7`
- **THEN** a toast shows the detail and `req-7`, no dialog opens, and the deliveries list is requested again

#### Scenario: New delivery in the list
- **WHEN** a replay succeeds in the All tab with Live off
- **THEN** the list is requested again and shows the new delivery with the replay tag

### Requirement: Focus after a row action
When a row action's dialog closes, the focus SHALL return to the button that opened it. If that button no longer exists,
the focus SHALL go to the Replay button of the same row, and if the row is gone, to the selected tab.

#### Scenario: Dismissed
- **WHEN** the user opens the cancel confirmation and presses Escape
- **THEN** the row's Cancel button has the focus

#### Scenario: Row gone
- **WHEN** a cancel succeeds in the Pending tab and the row leaves the list
- **THEN** the Pending tab has the focus

