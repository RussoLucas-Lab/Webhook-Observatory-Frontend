## ADDED Requirements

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
The index SHALL expose option lists for filter pickers: all projects (`{ id, name }`, sorted by name) and endpoints
(`{ id, name, projectId, status }`, sorted by name), optionally restricted to one project. Revoked and disabled
endpoints SHALL be included (their past events remain listable). Options SHALL come from the cached index without
extra requests.

#### Scenario: Endpoints of one project
- **WHEN** endpoint options are requested for project `p1` and the index holds endpoints of `p1` and `p2`
- **THEN** only `p1`'s endpoints are returned, sorted by name, including revoked ones
