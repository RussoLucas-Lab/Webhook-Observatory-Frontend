## MODIFIED Requirements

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
