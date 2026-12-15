# deliveries-list Specification

## Purpose
TBD - created by archiving change deliveries-list. Update Purpose after archive.
## Requirements
### Requirement: Deliveries query with cursor pagination
The Deliveries screen at `/deliveries` SHALL load `GET /api/v1/deliveries` with `limit=50` and the filters from the URL.
- The next page SHALL be requested with `cursor=<next_cursor>` only when the user activates "Load more". When
  `next_cursor` is `null`, "Load more" SHALL NOT be shown.
- The screen SHALL NOT show totals or page numbers. Its header SHALL read "Deliveries" with the note "Showing latest · no
  totals".
- Returning to a tab or filter whose data is older than about 30 s SHALL refetch its loaded pages, and the cached rows
  SHALL stay visible meanwhile.

#### Scenario: Load more
- **WHEN** the first page returns `next_cursor: "c2"` and the user activates "Load more"
- **THEN** a request with `cursor=c2` and the same filters is sent, and its items are added below the loaded ones

#### Scenario: Filters change
- **WHEN** the user selects another tab
- **THEN** the list starts from the first page of that tab, and rows of the previous tab are not shown

### Requirement: Delivery columns
Each row SHALL show, in this order:
1. **Status:** a `StatusBadge` of kind `delivery` with the display status, so a `pending` or `retry_scheduled` delivery
   to a disabled destination shows **Paused**
2. **Destination:** the resolved name, with the short id as fallback, and a `ReplayTag` when `is_replay`
3. **Event:** the event's short id in monospace, linking to `/events/<event_id>`, with a control that copies the full id
4. **Tries:** `attempt_count / max_attempts`
5. **Last error:** `last_error_code` as an `ErrorCodeChip`, or `—`. Unknown codes SHALL be shown as received.
6. **Next / done:** a countdown ("retry in" for `retry_scheduled`, "due in" for `pending`), "paused", "in progress", or
   the completion time
7. **Created:** relative, with the absolute UTC time in a tooltip
8. **Actions**

The table SHALL use semantic table markup with column headers.

#### Scenario: Retry scheduled
- **WHEN** a row is `retry_scheduled`, its destination is active, and `next_attempt_at` is 18 s ahead
- **THEN** it shows the "Retry scheduled" badge and a live "retry in 18s"

#### Scenario: Paused retry
- **WHEN** a row is `retry_scheduled` and its destination is `disabled`
- **THEN** it shows the "Paused — destination disabled" badge and "paused", with no countdown

#### Scenario: Unresolved destination
- **WHEN** the destination id is not in the name index
- **THEN** the row shows the first 8 characters of the id

### Requirement: Opening a delivery
Each row SHALL have one main control, labelled with the destination and the status, that covers the row and opens the
delivery side sheet over the list. The event link, the copy control and the action buttons SHALL keep their own behaviour
and SHALL NOT open the sheet. The list SHALL stay mounted under the sheet, with its loaded pages and scroll position.

#### Scenario: Open with the keyboard
- **WHEN** the user focuses a row's main control on `/deliveries?status=dead_letter` and presses Enter
- **THEN** the sheet opens with that delivery, and the URL has both `status=dead_letter` and `delivery=<id>`

#### Scenario: Event link
- **WHEN** the user activates the event link of a row
- **THEN** the app navigates to `/events/<event_id>` and no sheet opens

### Requirement: Live polling of the first page
While Live is on, the screen SHALL poll the first page with the same filters at the shared Live interval, only after the
first page has loaded and only while the browser tab is visible. A poll SHALL NOT refetch the pages loaded with "Load
more". With Live off, no polling request SHALL be sent. The screen SHALL report its latest update to the Live context.

#### Scenario: Loaded pages kept
- **WHEN** three pages are loaded in the All tab and a poll returns
- **THEN** one request without a cursor was sent, and the rows of the three pages are still shown

#### Scenario: Live off
- **WHEN** the user turns Live off
- **THEN** no further deliveries list requests are sent until Live is turned on or the user acts

### Requirement: Merge by id
The screen SHALL combine the loaded pages, the polled first pages, and the delivery last opened or acted on into one
list:
- one row per delivery id
- for one id, the copy with the latest `updated_at` wins
- ordered by `created_at` descending, then `id` descending
- rows that slid out of the polled first page because newer ones arrived SHALL stay in the list

#### Scenario: Update in place
- **WHEN** a row in the All tab is `processing` and a poll returns it as `succeeded`
- **THEN** the list has one row for it, in the same position, showing "Succeeded"

#### Scenario: Older copy arrives late
- **WHEN** the All tab shows a delivery as `cancelled` and a response with an older `updated_at` has it as
  `retry_scheduled`
- **THEN** the row still shows "Cancelled"

#### Scenario: Row follows the open sheet
- **WHEN** the sheet's own polling finds that the open delivery is now `succeeded`
- **THEN** its row in the All tab shows "Succeeded" without waiting for a list request

### Requirement: Rows leave a tab they no longer match
A row SHALL be removed from the list when either is true:
- its latest known copy has a status other than the selected tab's
- a new polled first page covers the row's position but does not contain it. A page with fewer items than the limit
  covers every position; a full page covers the positions down to its last item.

Rows below the covered positions SHALL stay. A removed row SHALL appear again when a newer copy matches the tab.

#### Scenario: Retry completed
- **WHEN** the Retry scheduled tab shows a delivery and the next poll, with fewer than 50 items, does not contain it
- **THEN** the row is removed

#### Scenario: Row below the polled page
- **WHEN** the Dead letter tab has 80 rows loaded and a poll returns the newest 50
- **THEN** the other 30 rows stay

#### Scenario: Row comes back
- **WHEN** a delivery left the Retry scheduled tab because it was being processed, and a later poll returns it as
  `retry_scheduled` again
- **THEN** its row is shown again

### Requirement: New-row highlight
Rows that a poll adds SHALL get the new-row highlight for about 2.5 s, without animation under reduced motion. Rows from
the first load or from "Load more" SHALL NOT be highlighted.

#### Scenario: Polled row
- **WHEN** a poll brings a delivery that was not in the list
- **THEN** only that row is highlighted, and the highlight goes away after the period

### Requirement: Live gap detection
When a poll returns a full page whose items are all newer than the known rows and none of them is known, the screen SHALL
NOT merge it. It SHALL show the notice "More new deliveries arrived than fit in one page." with a "Show latest" action
that restarts the list from the first page with the same filters.

#### Scenario: Gap
- **WHEN** 60 deliveries are created between two polls of the All tab
- **THEN** the notice is shown, the rows stay as they were, and "Show latest" reloads the list with the newest on top

### Requirement: Loading, empty and error states
- **Loading:** a table skeleton while the first page loads. The tabs and filters SHALL stay usable.
- **Empty, All tab, no filters:** "No deliveries yet", with a hint that deliveries are created when an event reaches an
  endpoint linked to a destination.
- **Empty, status tab, no filters:** a message that names the status. For Dead letter it SHALL be "No dead letters", with
  the hint "Deliveries that failed and won't be retried appear here."
- **Empty with a destination or event filter:** "No deliveries match these filters" with a "Clear filters" action.
- **First page failed:** `ErrorState` with the problem's `detail`, the request id and Retry.
- **"Load more" failed:** the inline error of `LoadMore`, keeping the rows.
- **Poll failed:** the rows stay and no error is shown.

#### Scenario: Empty queue
- **WHEN** the Dead letter tab returns no items and no filter is active
- **THEN** "No dead letters" is shown, without "Clear filters"

#### Scenario: Empty with filters
- **WHEN** a destination filter is active and the list is empty
- **THEN** "Clear filters" is shown, and it removes the destination and event id filters and keeps the tab

#### Scenario: First page fails
- **WHEN** the first page answers 500 with request id `req-1`
- **THEN** `ErrorState` shows the detail and `req-1`, and Retry sends the request again

#### Scenario: Poll fails
- **WHEN** rows are shown and a poll answers 500
- **THEN** the rows stay and no error replaces them

### Requirement: Limit of rows added by Live
The list SHALL show at most 500 rows that came only from polls. When it reaches that limit it SHALL stop adding rows and SHALL show
the notice "Live added 500 new deliveries. Show the latest to continue." with the "Show latest" action, which restarts the list from
the first page with the same filters.
- Later polls SHALL still update the rows already shown, and remove those that no longer match the tab.
- Rows from the first load and from "Load more", and rows that left the tab, SHALL NOT count.
- When the gap notice would also apply, only this notice SHALL be shown.

#### Scenario: Limit reached
- **WHEN** polls have added 500 deliveries to the All tab and the next poll brings 10 more
- **THEN** the 10 are not added, and the notice with "Show latest" is shown

#### Scenario: Rows that left
- **WHEN** 600 deliveries have passed through the Pending tab and 5 are shown
- **THEN** no notice is shown, and new pending deliveries are added

#### Scenario: Start again
- **WHEN** the user activates "Show latest"
- **THEN** the list restarts from the first page, without the notice, and Live adds rows again

