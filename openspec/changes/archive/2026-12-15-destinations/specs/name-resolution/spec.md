## ADDED Requirements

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
