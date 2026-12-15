# events-list Specification

## Purpose
TBD - created by archiving change events-list. Update Purpose after archive.
## Requirements
### Requirement: Events query with cursor pagination
The Events screen SHALL load `GET /api/v1/events` with `limit=50` and the API query derived from the URL filters,
through a TanStack infinite query whose key comes from the query-keys factory and includes those params. The next page
SHALL be requested with `cursor=<next_cursor>` only when the user activates "Load more"; when `next_cursor` is `null`
no "Load more" control is shown. The screen SHALL NOT show totals or page numbers; the header SHALL read "Events" with
the note "Showing latest · no totals".

#### Scenario: Load more
- **WHEN** the first page returns 50 items with `next_cursor: "c2"` and the user activates "Load more"
- **THEN** a request with `cursor=c2` and the same filters is sent and its items are appended below the first 50

#### Scenario: Last page
- **WHEN** a page returns `next_cursor: null`
- **THEN** no "Load more" button is rendered

#### Scenario: Filters change
- **WHEN** the URL filters change
- **THEN** the list restarts from the first page for the new filters and loaded pages of the old filters are not shown

### Requirement: Event columns
Each row SHALL show, in this order: received time (`Timestamp`: relative, absolute UTC in a tooltip); delivery
(`StatusBadge` of kind `event` for `delivery_summary.overall_status`, `DeliveryRatio`, and `RecoveredMarker`); endpoint
name (resolved by `endpoint_id` with short-id fallback); external event id (monospace, `—` when null); content type
(monospace, `—` when null); body size (`formatBytes`, right aligned, `0 B` for an empty body); source IP (monospace,
`—` when null). The table SHALL use semantic table markup with column headers. There SHALL be no project column.

#### Scenario: Recovered failed event
- **WHEN** a row renders the §12 item `a80f3c21…` (`failed`, succeeded 1, dead_letter 1, total 2)
- **THEN** the delivery cell shows the "Failed" badge, `1/2` and "replayed OK"

#### Scenario: Nullable fields
- **WHEN** a row renders the §12 item `29c5b8e0…` (no external id, no content type, body size 0, no source IP)
- **THEN** external id, content type and source IP show `—` and size shows `0 B`

#### Scenario: Unknown rollup value
- **WHEN** an item carries an `overall_status` the app does not know
- **THEN** the row still renders, with the `StatusBadge` fallback

### Requirement: Row navigation
Activating a row (click, or Enter on its focusable link) SHALL navigate to `/events/<id>`. Each row SHALL contain a
real link to the detail route so it is keyboard reachable with a visible focus ring and supports opening in a new tab.

#### Scenario: Keyboard open
- **WHEN** the user tabs to a row's link and presses Enter
- **THEN** the app navigates to `/events/<that event id>`

### Requirement: Live polling of the first page
While Live is on (shared Live context), the screen SHALL poll the first page (`limit=50`, same API query, no cursor)
at the context's refetch interval, only after the initial page has loaded and only while the tab is visible. Polling
SHALL NOT refetch the pages loaded with "Load more", and the infinite query SHALL NOT refetch on an interval or window
focus. When Live is off, no polling request SHALL be sent. The screen SHALL report its latest data update time to the
Live context.

#### Scenario: Live on
- **WHEN** Live is on and the first page has loaded
- **THEN** a request for the first page (no cursor) is sent about every 4 s and the top bar shows "updated Ns ago"

#### Scenario: Live off
- **WHEN** the user turns Live off
- **THEN** no further events requests are sent until Live is turned on again

#### Scenario: Loaded pages kept
- **WHEN** three pages are loaded and a poll returns
- **THEN** all rows of the three pages remain visible and no request with a cursor is sent by the poll

### Requirement: Merge by id
A pure merge helper SHALL combine the polled first page with the loaded pages into one list: one row per event id
(no duplicates), the polled copy replacing an older copy of the same event (so rollup status, ratio and recovered
marker update in place), ordered by `received_at` descending then `id` descending. Rows already loaded SHALL never be
removed by a poll, including rows that no longer match a `delivery_status` filter (they keep their last known data).

#### Scenario: Status update in place
- **WHEN** a loaded row `29c5b8e0…` is `in_progress` and the poll returns it as `succeeded`
- **THEN** the merged list has one `29c5b8e0…` row showing `succeeded`, at the same position

#### Scenario: New event on top
- **WHEN** the poll returns an event newer than every loaded row
- **THEN** it appears first and every previously loaded row is still present

#### Scenario: Row leaves the filter
- **WHEN** `delivery_status=in_progress` is active and a loaded event is absent from the latest poll because it
  succeeded
- **THEN** the row stays in the list with its last known data

### Requirement: New-row highlight
Rows that first appear through a Live poll (not the initial load, not "Load more") SHALL get the new-row highlight for
about 2–3 s. A pure helper SHALL compute the new ids as the merged ids not present in the previous merged list. The set
of known ids SHALL reset when the filters change.

#### Scenario: Polled row highlighted
- **WHEN** a poll brings event `e9` that was not in the list before
- **THEN** only the `e9` row carries the highlight, and it is removed after the highlight period

#### Scenario: Load more not highlighted
- **WHEN** "Load more" appends 50 rows
- **THEN** none of them is highlighted

### Requirement: Live gap detection
The screen SHALL detect a Live gap: when a poll returns a full page (50 items) that does not overlap the loaded rows
and whose oldest item is newer than the newest loaded row, it SHALL skip merging that poll (to avoid a silent hole) and SHALL show a notice "More new events
arrived than fit in one page" with a "Show latest" action that resets the list to the first page for the current
filters.

#### Scenario: Gap
- **WHEN** 60 events arrive between two polls
- **THEN** the notice with "Show latest" is shown, and activating it reloads the list from the first page with the
  newest events on top

### Requirement: Loading, empty and error states
The screen SHALL show a table skeleton while the first page loads. With an empty first page it SHALL show "No events
yet" (with a hint that events appear when a webhook is sent to an ingest URL) when no filter is active, and "No events
match these filters" with a "Clear filters" action when any filter is active. A failed first page SHALL show
`ErrorState` with the problem detail (including a 422 detail), the request id and a Retry action. A failed "Load more"
SHALL show the inline `LoadMore` error and keep loaded rows. A failed poll SHALL keep the current rows (connectivity
and 401 handling stay global).

#### Scenario: Empty without filters
- **WHEN** the first page is empty and no filter is active
- **THEN** "No events yet" is shown and no "Clear filters" action

#### Scenario: Empty with filters
- **WHEN** the first page is empty and `delivery_status=failed` is active
- **THEN** "No events match these filters" is shown and "Clear filters" removes every filter from the URL

#### Scenario: Initial error
- **WHEN** the first page fails with a 500 problem carrying `X-Request-ID: req-1`
- **THEN** `ErrorState` shows the detail and `req-1`, and Retry refetches

#### Scenario: Poll failure keeps rows
- **WHEN** rows are displayed and a poll fails with a 500
- **THEN** the rows stay visible and no `ErrorState` replaces the table

### Requirement: Embedded events list
The events list SHALL be usable inside another screen with a fixed API query and without the filter bar or the page title.
It SHALL keep the columns, pagination, Live polling, merge, highlight, gap notice and states of the Events screen, and the host
SHALL be able to replace the content shown when there are no events. The Events screen itself SHALL behave as before.

#### Scenario: Live in a host screen
- **WHEN** the list is embedded with a `project_id`, Live is on, and a new event of that project arrives
- **THEN** the event appears on top with the highlight, and the top bar shows the age of that update

#### Scenario: Show latest in a host screen
- **WHEN** the embedded list shows the gap notice and the user activates "Show latest"
- **THEN** the list restarts from the first page with the same query

#### Scenario: Host's empty content
- **WHEN** the embedded list has no events and the host gives its own empty content
- **THEN** that content is shown instead of "No events yet"

### Requirement: Limit of rows added by Live
The list SHALL show at most 500 rows that came only from polls. When it reaches that limit it SHALL stop adding rows and SHALL show
the notice "Live added 500 new events. Show the latest to continue." with the "Show latest" action, which restarts the list from the
first page with the same query.
- Later polls SHALL still update the rows already shown.
- Rows from the first load and from "Load more" SHALL NOT count.
- When the gap notice would also apply, only this notice SHALL be shown.

#### Scenario: Limit reached
- **WHEN** polls have added 500 events and the next poll brings 10 more
- **THEN** the 10 are not added, and the notice with "Show latest" is shown

#### Scenario: Update at the limit
- **WHEN** the limit was reached and a poll returns a shown event as `succeeded`
- **THEN** its row shows "Succeeded"

#### Scenario: Start again
- **WHEN** the user activates "Show latest"
- **THEN** the list restarts from the first page, without the notice, and Live adds rows again

