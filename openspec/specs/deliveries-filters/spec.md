# deliveries-filters Specification

## Purpose
TBD - created by archiving change deliveries-list. Update Purpose after archive.
## Requirements
### Requirement: Filter model in the URL
The filters SHALL live only in the search parameters of `/deliveries`:
- `status`: one of `pending`, `processing`, `retry_scheduled`, `succeeded`, `dead_letter`, `cancelled`. Absent means All.
- `destination_id` and `event_id`: UUIDs

Pure helpers SHALL parse and serialise them so that parsing a serialised filter gives the same filter. Invalid values
SHALL be dropped, removed from the URL without a new history entry, and never sent to the API. Unrelated parameters,
including `delivery`, SHALL be kept. A user's change of tab or filter SHALL add a history entry.

#### Scenario: Deep link
- **WHEN** a connected user opens `/deliveries?status=dead_letter&destination_id=<uuid>`
- **THEN** the Dead letter tab is selected, the destination chip is shown, and the first request has both parameters

#### Scenario: Invalid values
- **WHEN** the URL is `/deliveries?status=paused&event_id=abc`
- **THEN** the All tab is selected, no chip is shown, and the request has neither parameter

#### Scenario: Back
- **WHEN** the user goes from All to Dead letter and presses the browser's Back
- **THEN** the All tab is selected again

### Requirement: Status tabs
The screen SHALL show seven tabs in this order: All, Pending, Processing, Retry scheduled, Succeeded, Dead letter,
Cancelled. Status labels SHALL come from the status map. Selecting a tab SHALL set `status`, and All SHALL remove it. The
other filters SHALL be kept. Arrow keys SHALL move the focus between tabs without selecting, and Enter or Space SHALL
select.

#### Scenario: Tab to query parameter
- **WHEN** the user selects each tab in turn
- **THEN** the request has the matching `status` value, and none for All

#### Scenario: Keyboard
- **WHEN** the focus is on All and the user presses the right arrow twice, then Enter
- **THEN** the Processing tab is selected, and no request was sent for Pending

### Requirement: Dead-letter count
The Dead letter tab SHALL show a count from `GET /api/v1/stats/overview` (`deliveries.by_status.dead_letter`) for
deliveries created in the last 7 days, labelled "7d", in the dead-letter colour. No other tab SHALL show a count.
- With a destination filter, the count SHALL be for that destination.
- With an event id filter, the count SHALL NOT be requested or shown.
- A count of zero, a pending request or a failed request SHALL show no badge and no error.
- The count SHALL refresh about every 30 s while Live is on.
- The tab's accessible name SHALL state the count and the period.

#### Scenario: Count shown
- **WHEN** the overview reports 21 dead letters
- **THEN** the Dead letter tab shows `21 · 7d`, and the other tabs have no count

#### Scenario: Destination filter
- **WHEN** the user filters by a destination
- **THEN** the overview request has that `destination_id`

#### Scenario: Stats fail
- **WHEN** the overview request answers 500
- **THEN** the tab has no badge, no error is shown, and the list works

### Requirement: Destination and event id filters
The filter bar SHALL offer:
- a **Destination** menu with every known destination, sorted by name, each with its project's name, and disabled ones
  marked as such
- an **event id** input with an accessible label, applied with Enter. It SHALL trim the value and accept only a full
  UUID; otherwise it SHALL show an error message linked to the input and SHALL NOT change the URL.

Active filters SHALL be shown as removable chips: `destination: <name>` (short id when unresolved) and
`event: <short id>`. "Clear all" SHALL remove both and keep the tab.

#### Scenario: Filter by event
- **WHEN** the user types a full event id surrounded by spaces and presses Enter
- **THEN** the URL has the trimmed `event_id`, the chip shows its first 8 characters, and the input is empty

#### Scenario: Short id rejected
- **WHEN** the user enters `8f3a2c1d` and presses Enter
- **THEN** an error asks for the full event id, and no request is sent

#### Scenario: Clear all
- **WHEN** the Dead letter tab has a destination and an event id filter and the user activates "Clear all"
- **THEN** both chips go away and the Dead letter tab is still selected

