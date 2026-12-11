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

#### Scenario: Shared cache entry
- **WHEN** the index already loaded project `p1`'s destinations and `useProjectDestinations("p1")` mounts without `fresh`
- **THEN** no new request is sent and the cached list is returned

#### Scenario: Fresh refresh updates the index
- **WHEN** `useProjectDestinations("p1", { fresh: true })` mounts and the API now reports `crm-sync` as `disabled`
- **THEN** one destinations request is sent, and `useResourceIndex().destinations` reports `crm-sync` with status `disabled`
