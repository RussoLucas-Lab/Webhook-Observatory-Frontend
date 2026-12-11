## ADDED Requirements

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
