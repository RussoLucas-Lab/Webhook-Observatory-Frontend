# dashboard-controls Specification

## Purpose
The dashboard's window, bucket and endpoint or destination filter, and their state in the URL.
## Requirements
### Requirement: Dashboard state in the URL
The dashboard's controls SHALL live only in the search parameters of `/dashboard`:
- `window`: `1h`, `24h` or `7d`. Absent means `24h`.
- `bucket`: `hour` or `day`. Absent means `hour`.
- `endpoint_id` or `destination_id`: a UUID

Pure helpers SHALL parse and serialise them so that parsing a serialised state gives the same state. Default values SHALL
be left out. Invalid values SHALL be dropped, removed from the URL without a new history entry, and never sent to the API.
Unrelated parameters, including `delivery`, SHALL be kept. A user's change of a control SHALL add a history entry.

#### Scenario: Defaults
- **WHEN** a connected user opens `/dashboard`
- **THEN** 24h and Hour are selected, no filter is active, and the URL has no parameters

#### Scenario: Deep link
- **WHEN** a connected user opens `/dashboard?window=7d&bucket=day&destination_id=<uuid>`
- **THEN** 7d, Day and that destination are selected, and the first statistics requests use them

#### Scenario: Invalid values
- **WHEN** the URL is `/dashboard?window=30d&bucket=minute&endpoint_id=abc`
- **THEN** the defaults are used, the parameters leave the URL, and no request carries those values

#### Scenario: Back
- **WHEN** the user goes from 24h to 7d and presses the browser's Back
- **THEN** 24h is selected again

### Requirement: One endpoint or one destination
At most one of `endpoint_id` and `destination_id` SHALL be active, and no request SHALL carry both. If the URL has both
with valid values, `endpoint_id` SHALL be kept and `destination_id` removed. There SHALL be no project filter.

#### Scenario: Choosing the other kind
- **WHEN** an endpoint is selected and the user selects a destination
- **THEN** the URL has `destination_id` and no `endpoint_id`

#### Scenario: Both in the URL
- **WHEN** the URL has a valid `endpoint_id` and a valid `destination_id`
- **THEN** only the endpoint filter is used, and `destination_id` leaves the URL

### Requirement: Filter menu
One menu SHALL offer "All endpoints / destinations", every known endpoint and every known destination, in labelled
groups, sorted by name, each with its project's name. Disabled and revoked ones SHALL be included and marked. The trigger
SHALL show the active filter's kind and name, or the short id while unresolved. The menu SHALL work with the keyboard and
expose which option is selected.

#### Scenario: Clear the filter
- **WHEN** a destination is selected and the user chooses "All endpoints / destinations"
- **THEN** neither id is in the URL, and the window and bucket are kept

#### Scenario: Names not loaded
- **WHEN** the resource index is still loading and `endpoint_id` is set
- **THEN** the trigger shows the endpoint's short id

### Requirement: Window and bucket controls
The screen SHALL show two `SegmentedControl`s with accessible names: the window (1h, 24h, 7d) and the bucket (Hour, Day).
- A combination whose worst case exceeds 744 buckets SHALL NOT be offered. The worst case SHALL count the extra bucket of
  a window that is not aligned to bucket bounds.
- Day SHALL be disabled for the 1h window, with a reason. Choosing 1h while Day is selected SHALL switch to Hour, and a
  URL with that combination SHALL be treated as an invalid `bucket`.

#### Scenario: Bucket limit
- **WHEN** the worst case is computed for every offered combination
- **THEN** it is at most 744, and for 7d by hour it is 169

#### Scenario: One hour by day
- **WHEN** the user is on 7d by Day and chooses 1h
- **THEN** Hour is selected, Day is disabled, and the series is requested with `bucket=hour`

### Requirement: Filter id that does not exist
The screen SHALL NOT present an id that doesn't exist as an endpoint or destination without activity: the statistics API
answers zeros for it. When the resource index has settled and doesn't contain the filter's id, the screen SHALL request
that endpoint or destination by id:
- On 404, it SHALL replace the three blocks with a message that the endpoint or destination was not found, the id, and a
  "Clear filter" action. The message SHALL NOT mention retention.
- On success, it SHALL use the returned name.
- On any other failure, it SHALL show the short id and keep the blocks.

When the index contains the id, no such request SHALL be sent.

#### Scenario: Unknown destination
- **WHEN** `destination_id` is not in the index and `GET /api/v1/destinations/{id}` answers 404
- **THEN** "Destination not found" is shown instead of zeros, and "Clear filter" returns to the unfiltered dashboard

#### Scenario: Index out of date
- **WHEN** the id is not in the index and the request answers 200 with the name `crm-sync`
- **THEN** the trigger shows `crm-sync` and the blocks are shown

#### Scenario: Lookup fails
- **WHEN** the request answers 500
- **THEN** the trigger shows the short id, and the statistics are shown

