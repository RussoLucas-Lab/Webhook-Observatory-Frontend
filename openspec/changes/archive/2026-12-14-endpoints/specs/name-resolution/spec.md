## ADDED Requirements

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
