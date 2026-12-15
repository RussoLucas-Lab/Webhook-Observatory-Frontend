## ADDED Requirements

### Requirement: Limit of rows added by Live
The list SHALL show at most 500 rows that came only from polls. When it reaches that limit it SHALL stop adding rows and SHALL show
the notice "Live added 500 new deliveries. Show the latest to continue." with the "Show latest" action, which restarts the list from
the first page with the same filters.
- Later polls SHALL still update the rows already shown, and remove those that no longer match the tab.
- Rows from the first load and from "Load more", and rows that left the tab, SHALL NOT count.
- When the gap notice would also apply, only this notice SHALL be shown.

#### Scenario: Limit reached
- **WHEN** polls have added 500 deliveries to the All tab and the next poll brings 10 more
- **THEN** the 10 are not added, and the notice with "Show latest" is shown

#### Scenario: Rows that left
- **WHEN** 600 deliveries have passed through the Pending tab and 5 are shown
- **THEN** no notice is shown, and new pending deliveries are added

#### Scenario: Start again
- **WHEN** the user activates "Show latest"
- **THEN** the list restarts from the first page, without the notice, and Live adds rows again
