## ADDED Requirements

### Requirement: Embedded events list
The events list SHALL be usable inside another screen with a fixed API query and without the filter bar or the page title.
It SHALL keep the columns, pagination, Live polling, merge, highlight, gap notice and states of the Events screen, and the host
SHALL be able to replace the content shown when there are no events. The Events screen itself SHALL behave as before.

#### Scenario: Live in a host screen
- **WHEN** the list is embedded with a `project_id`, Live is on, and a new event of that project arrives
- **THEN** the event appears on top with the highlight, and the top bar shows the age of that update

#### Scenario: Show latest in a host screen
- **WHEN** the embedded list shows the gap notice and the user activates "Show latest"
- **THEN** the list restarts from the first page with the same query

#### Scenario: Host's empty content
- **WHEN** the embedded list has no events and the host gives its own empty content
- **THEN** that content is shown instead of "No events yet"
