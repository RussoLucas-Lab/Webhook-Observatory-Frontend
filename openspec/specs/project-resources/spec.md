# project-resources Specification

## Purpose
The endpoints, destinations and events shown inside a project.
## Requirements
### Requirement: Endpoints table
The Endpoints tab SHALL list the project's endpoints from `GET /api/v1/projects/<id>/endpoints`, in every status, with:
- name, as a link to `/endpoints/<endpoint id>` that covers the row
- status, with `StatusBadge`
- token: the prefix followed by `••••`, in monospace. Nothing SHALL suggest that the rest can be shown.
- signed: "Yes" or "No", from `has_signature_secret`
- dedup header: `event_id_header` in monospace, or "—"
- creation time, relative, with UTC in a tooltip

#### Scenario: Sample endpoints
- **WHEN** the API returns the endpoints of EXPLORE §12
- **THEN** "orders" shows Active, `Ab3dE9xQ••••`, "Yes" and `X-Event-Id`
- **AND** "refunds (sandbox)" shows Disabled, "No" and "—", and "legacy" shows Revoked

### Requirement: Destinations table
The Destinations tab SHALL list the project's destinations from `GET /api/v1/projects/<id>/destinations`, in every status, with:
- name, as a link to `/destinations/<destination id>` that covers the row
- URL in monospace, truncated, with the full value available
- status, with `StatusBadge`
- timeout with its unit, and the maximum number of attempts
- auth header: its name in monospace, or "none". The value SHALL never be suggested as readable.
- creation time, relative, with UTC in a tooltip

#### Scenario: Sample destinations
- **WHEN** the API returns the destinations of EXPLORE §12
- **THEN** "Billing" shows Active, `10.0 s`, 5 and `Authorization`, and "Analytics" shows Disabled, `3.0 s`, 3 and "none"

### Requirement: Table pagination and states
Both tables SHALL request 50 rows and the next page only with "Load more", and SHALL NOT show totals. While the first page
loads they SHALL show skeleton rows. A failed first page SHALL show the detail, the request id and Retry. A failed next page
or background refetch SHALL keep the rows. Without rows, they SHALL show "No endpoints yet" or "No destinations yet" with the
setup guide.

#### Scenario: Load more endpoints
- **WHEN** the first page has a `next_cursor` and the user activates "Load more"
- **THEN** the next page is requested with that cursor and its rows are added below

#### Scenario: One table fails
- **WHEN** the destinations request answers 500
- **THEN** the Destinations tab shows the error with Retry, and the header and the other tabs still work

#### Scenario: No endpoints
- **WHEN** the project has no endpoints
- **THEN** the tab shows "No endpoints yet" and the setup guide

### Requirement: Project events tab
The Events tab SHALL show the Events list limited to the project (`project_id=<id>`), with its columns, Live polling, "Load
more" and states, but without the filter bar. "Open in Events" SHALL link to `/events?project_id=<id>`.

#### Scenario: Pre-filtered
- **WHEN** the user selects the Events tab
- **THEN** every events request has the project's `project_id` and no other filter

#### Scenario: Other parameters ignored
- **WHEN** the URL is `/projects/<id>?tab=events&delivery_status=failed`
- **THEN** the events request has no `delivery_status`

### Requirement: Creating endpoints and destinations through the API
Creating a destination SHALL be the only step of the setup that is done through the API, until the change that builds that action
adds it. Meanwhile, the project's screen SHALL NOT show a button to create destinations, not even a disabled one. When the
destination step is the setup guide's current one, it SHALL say that it is done through the API, and SHALL show
`POST /api/v1/projects/<id>/destinations` with a copy button. The guide SHALL NOT show an API request for any other step.

#### Scenario: No dead buttons
- **WHEN** a project without endpoints and destinations is shown
- **THEN** there is no "New destination" button on any tab

#### Scenario: Request for the current step
- **WHEN** the project has an endpoint and no destinations, and the Destinations tab is shown
- **THEN** the guide shows `POST /api/v1/projects/<id>/destinations` with the project's real id and a copy button

#### Scenario: Endpoint and link steps
- **WHEN** the current step is creating an endpoint or linking
- **THEN** the guide shows no API request

