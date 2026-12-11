# events-filters Specification

## Purpose
TBD - created by archiving change events-list. Update Purpose after archive.
## Requirements
### Requirement: Filter model and URL serialisation
The events filters SHALL live only in the URL search params of `/events`, using these keys: `project_id` (UUID),
`endpoint_id` (UUID), `external_event_id` (string, 1–255 characters after trimming), `delivery_status` (one of
`no_deliveries`, `failed`, `in_progress`, `succeeded`, `cancelled`), and a time window given either as `range`
(`1h`, `24h` or `7d`) or as `from` / `to` (ISO 8601 instants). Pure helpers SHALL parse search params into a typed
filter object and serialise a filter object back, such that `parse(serialise(f))` equals `f` for every valid `f`.
Parsing SHALL silently drop invalid values (malformed UUID, unknown status, unknown range, unparseable or offset-less
date, empty or over-long external id) instead of sending them to the API. When `range` is present, `from` and `to`
SHALL be ignored. Serialisation SHALL omit empty filters, write `from` / `to` as UTC ISO strings ending in `Z`, and
preserve unrelated search params.

#### Scenario: Round trip
- **WHEN** the filters `{ projectId: "1c8f…", deliveryStatus: "failed", range: "24h" }` are serialised and parsed back
- **THEN** the parsed object equals the original and the search string contains `project_id`, `delivery_status=failed`
  and `range=24h` but no `from` or `to`

#### Scenario: Invalid values dropped
- **WHEN** the URL is `/events?endpoint_id=nope&delivery_status=broken&from=2026-12-10T10:00:00`
- **THEN** the parsed filters are empty (the offset-less `from` is dropped) and no request carries those values

#### Scenario: Offset normalised to Z
- **WHEN** the URL carries `from=2026-12-10T12:00:00%2B02:00`
- **THEN** the filters hold the instant `2026-12-10T10:00:00.000Z` and re-serialisation writes it with `Z`

#### Scenario: Range wins over explicit bounds
- **WHEN** the URL carries both `range=1h` and `from=…`
- **THEN** the parsed filters use the 1 h range and ignore `from` / `to`

### Requirement: Filters to API query
A pure helper SHALL map the filter object to `GET /api/v1/events` query params (`project_id`, `endpoint_id`,
`external_event_id`, `delivery_status`, `from`, `to`), resolving a `range` preset to `from = now − duration` (no `to`)
with an injectable clock. The resolved `from` SHALL stay fixed while the filters are unchanged (so paging and polling
use the same window), and be recomputed when the filters change or the list is reset. `from` / `to` SHALL always be
sent with `Z`.

#### Scenario: Range resolved once
- **WHEN** the filters hold `range=24h` and the clock reads `2026-12-11T15:00:00Z`
- **THEN** the API query has `from=2026-12-10T15:00:00.000Z` and no `to`, and loading the next page reuses that `from`

#### Scenario: Explicit bounds
- **WHEN** the filters hold `from=2026-12-10T00:00:00.000Z` and `to=2026-12-11T00:00:00.000Z`
- **THEN** both are sent unchanged

### Requirement: Filter bar
The Events screen SHALL show a filter bar with a "+ Filter" trigger that lists Project, Endpoint, Time range,
External id and Delivery status, each opening an editor:
project — a select of projects from the name index; endpoint — a select of endpoints (restricted to the selected
project when one is set, showing revoked/disabled endpoints with their status); time range — presets "Last 1 hour",
"Last 24 hours", "Last 7 days" plus a custom from/to entered in UTC with `from` before `to` validated; external id — a
text input (exact, case-sensitive match, trimmed, max 255); delivery status — one of the five rollup values rendered
with `StatusBadge`. Applying an editor SHALL update the URL (a new history entry), which resets pagination. Editors
SHALL be keyboard operable with labelled inputs.

#### Scenario: Apply an external id
- **WHEN** the user opens "+ Filter" → External id, types `evt_1QF8aK2` and applies
- **THEN** the URL gains `external_event_id=evt_1QF8aK2` and the list reloads from the first page with that filter

#### Scenario: Invalid custom range
- **WHEN** the user enters a custom `to` earlier than `from`
- **THEN** the editor shows a validation message and does not apply

#### Scenario: Project change clears a foreign endpoint
- **WHEN** the endpoint filter is set to an endpoint of project A and the user sets the project filter to project B
- **THEN** the endpoint filter is removed

### Requirement: Filter chips and Clear all
Each active filter SHALL render as a removable chip: `project: <name>`, `endpoint: <name>` (names resolved through the
name index, falling back to the short id), `range: last 24h` (or `range: <from> → <to>` in UTC for explicit bounds,
with an open end shown as `…`), `external id: <value>`, `status: <value>`. Removing a chip SHALL remove only that
filter from the URL; "Clear all" SHALL remove every events filter param and keep unrelated params.

#### Scenario: Remove one chip
- **WHEN** filters project, range and status are active and the user removes the `status: failed` chip
- **THEN** the URL keeps `project_id` and `range` and drops `delivery_status`

#### Scenario: Unresolved name
- **WHEN** the endpoint filter id is not in the name index
- **THEN** the chip reads `endpoint: <first 8 characters of the id>`

### Requirement: Failed preset
The filter bar SHALL show a one-click "Failed" toggle button (`aria-pressed`) that sets `delivery_status=failed` while
keeping the other filters, and removes it again when pressed while active. It SHALL appear pressed whenever
`delivery_status=failed`, however that value was set.

#### Scenario: Apply preset
- **WHEN** the URL has `project_id=…` and the user presses "Failed"
- **THEN** the URL has `project_id=…&delivery_status=failed` and the button is pressed

#### Scenario: Toggle off
- **WHEN** `delivery_status=failed` is active and the user presses "Failed"
- **THEN** `delivery_status` is removed and the button is not pressed

