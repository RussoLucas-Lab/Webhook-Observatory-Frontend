## ADDED Requirements

### Requirement: Limit of rows added by Live
The list SHALL show at most 500 rows that came only from polls. When it reaches that limit it SHALL stop adding rows and SHALL show
the notice "Live added 500 new events. Show the latest to continue." with the "Show latest" action, which restarts the list from the
first page with the same query.
- Later polls SHALL still update the rows already shown.
- Rows from the first load and from "Load more" SHALL NOT count.
- When the gap notice would also apply, only this notice SHALL be shown.

#### Scenario: Limit reached
- **WHEN** polls have added 500 events and the next poll brings 10 more
- **THEN** the 10 are not added, and the notice with "Show latest" is shown

#### Scenario: Update at the limit
- **WHEN** the limit was reached and a poll returns a shown event as `succeeded`
- **THEN** its row shows "Succeeded"

#### Scenario: Start again
- **WHEN** the user activates "Show latest"
- **THEN** the list restarts from the first page, without the notice, and Live adds rows again
