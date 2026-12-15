# name-resolution Specification

## Purpose
TBD - created by archiving change api-client-and-shell. Update Purpose after archive.
## Requirements
### Requirement: Resource name index
The app SHALL build a cached index of endpoints and destinations by loading every project (`GET /api/v1/projects`,
following `next_cursor` with `limit=200`) and, for each project, its endpoints and destinations lists (also following
cursors). The index SHALL map each id to `{ name, projectId, status }` and SHALL be shared through TanStack Query with
a stale time of several minutes, so repeated lookups do not refetch. Query keys SHALL come from the query-keys
factory so later setup screens can invalidate them.

#### Scenario: Shared cache
- **WHEN** two components resolve endpoint names in the same render
- **THEN** each list endpoint is requested at most once

### Requirement: Name lookup with short-id fallback
Hooks `useEndpointName(id)` and `useDestinationName(id)` SHALL return the resolved name when the index contains the id,
and otherwise (index loading, failed, or id unknown) the short id (first 8 characters), with a flag telling whether the
value is a resolved name.

#### Scenario: Known id
- **WHEN** the index maps destination `d1…` to `billing-api`
- **THEN** `useDestinationName("d1…")` returns `billing-api` with `resolved: true`

#### Scenario: Unknown id
- **WHEN** the id is not in the index
- **THEN** the hook returns the first 8 characters of the id with `resolved: false`

### Requirement: Fresh project destinations
A hook `useProjectDestinations(projectId, { fresh })` SHALL return the full destinations list of one project (all
pages, `DestinationRead` items, with name and status).
- It SHALL use the same query key as the resource index's per-project destinations query, so both share one cache
  entry.
- With `fresh: true` it SHALL refetch on mount even if the cached data is not stale. The refreshed names and statuses
  SHALL then appear wherever the index is used (for example, the paused derivation in the deliveries panel).
- While `projectId` is `undefined` (the caller is still resolving it) it SHALL NOT send a request. When the id becomes
  known because the index has just loaded that project's destinations, it SHALL NOT request them a second time.

#### Scenario: Shared cache entry
- **WHEN** the index already loaded project `p1`'s destinations and `useProjectDestinations("p1")` mounts without `fresh`
- **THEN** no new request is sent and the cached list is returned

#### Scenario: Fresh refresh updates the index
- **WHEN** `useProjectDestinations("p1", { fresh: true })` mounts and the API now reports `crm-sync` as `disabled`
- **THEN** one destinations request is sent, and `useResourceIndex().destinations` reports `crm-sync` with status `disabled`

#### Scenario: Project resolved by a cold index
- **WHEN** the hook mounts with `fresh` and an `undefined` project, and the index then loads and resolves it to `p1`
- **THEN** `p1`'s destinations are requested once in total

### Requirement: Project name lookup
A hook `useProjectName(id)` SHALL return the project's name from the cached all-projects list used by the resource
index, and otherwise (loading, failed, unknown id) the short id, with the same `{ label, resolved }` shape as the
endpoint and destination lookups. It SHALL NOT issue requests beyond those the index already makes.

#### Scenario: Known project
- **WHEN** the cached projects list contains `1c8f4b2e…` named `shop-prod`
- **THEN** `useProjectName("1c8f4b2e…")` returns `shop-prod` with `resolved: true`

#### Scenario: Unknown project
- **WHEN** the id is not in the cached list
- **THEN** the hook returns the first 8 characters with `resolved: false`

### Requirement: Filter option lists
The index SHALL expose option lists for filter pickers: all projects (`{ id, name }`, sorted by name), endpoints
(`{ id, name, projectId, status }`, sorted by name), optionally restricted to one project, and all destinations, with the
same shape and order as endpoints. Revoked and disabled endpoints and disabled destinations SHALL be included (their past
events and deliveries remain listable). Options SHALL come from the cached index without extra requests.

#### Scenario: Endpoints of one project
- **WHEN** endpoint options are requested for project `p1` and the index holds endpoints of `p1` and `p2`
- **THEN** only `p1`'s endpoints are returned, sorted by name, including revoked ones

#### Scenario: Destinations
- **WHEN** destination options are requested and the index holds destinations of `p1` and `p2`
- **THEN** the destinations of both projects are returned, sorted by name, including disabled ones, without extra requests

### Requirement: Index refresh after a project change
After creating or renaming a project, the cached project lists SHALL be invalidated: the paginated list and the full list of the
resource index. Project names and project filter options SHALL then be up to date wherever they are shown next, without
waiting for the index's stale time. The change SHALL NOT make the project's endpoints and destinations be requested again.

#### Scenario: New project in the filter
- **WHEN** the index is cached, the user creates "Shop EU" and then opens the Project filter on `/events`
- **THEN** "Shop EU" is one of the options

#### Scenario: Renamed project
- **WHEN** the user renames "Shop" to "Shop US" and opens an event of that project
- **THEN** the event shows "Shop US" as its project

#### Scenario: Children not refetched
- **WHEN** the user renames a project with the Endpoints tab open
- **THEN** no new request for its endpoints is sent because of the rename

### Requirement: Index refresh after an endpoint change
After creating, changing or revoking an endpoint, the cached endpoint lists of its project SHALL be invalidated: the paginated
list and the full list of the resource index. Endpoint names, statuses and filter options SHALL then be up to date wherever they
are shown next, without waiting for the index's stale time. The change SHALL NOT make the project's destinations be requested
again.

#### Scenario: New endpoint in the filter
- **WHEN** the index is cached, the user creates "orders" and then opens the Endpoint filter on `/events`
- **THEN** "orders" is one of the options

#### Scenario: Status in the table
- **WHEN** the user disables an endpoint on its screen and goes back to the project
- **THEN** the endpoints table shows it as Disabled

#### Scenario: Destinations not refetched
- **WHEN** the user disables an endpoint
- **THEN** no request for the project's destinations is sent because of it

### Requirement: Index refresh after a destination change
After creating or changing a destination, the cached destination lists of its project SHALL be invalidated: the paginated list and
the full list of the resource index. Destination names, statuses and filter options, and the paused state derived from them, SHALL
then be up to date wherever they are shown next, without waiting for the index's stale time. The change SHALL NOT make the
project's endpoints be requested again.

#### Scenario: New destination in the filter
- **WHEN** the index is cached, the user creates "Billing" and then opens the Destination filter on `/deliveries`
- **THEN** "Billing" is one of the options

#### Scenario: Paused in the Deliveries list
- **WHEN** the index is cached, the user disables a destination and then opens `/deliveries`
- **THEN** its waiting deliveries show "Paused — destination disabled"

#### Scenario: Endpoints not refetched
- **WHEN** the user renames a destination
- **THEN** no request for the project's endpoints is sent because of it

