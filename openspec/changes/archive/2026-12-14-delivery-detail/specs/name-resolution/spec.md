## MODIFIED Requirements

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
