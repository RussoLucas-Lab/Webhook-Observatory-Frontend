## ADDED Requirements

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
