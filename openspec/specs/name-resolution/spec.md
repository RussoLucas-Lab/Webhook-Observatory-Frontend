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

