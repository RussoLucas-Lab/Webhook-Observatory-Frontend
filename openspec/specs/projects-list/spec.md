# projects-list Specification

## Purpose
The list of projects, with its pagination and states.
## Requirements
### Requirement: Projects list
The Projects screen at `/projects` SHALL list the projects from `GET /api/v1/projects` with `limit=50`, in the order of the
API (newest first), as a table with column headers:
- name, as a link to `/projects/<id>` that covers the row
- description on one truncated line, or "—" when it is null or empty
- creation time, relative, with the absolute UTC time in a tooltip

The screen SHALL NOT show totals, counts per project, or a delete action.

#### Scenario: Sample list
- **WHEN** the API returns the projects of EXPLORE §12
- **THEN** "Payments" shows "Provider webhooks", "Shop" shows "—" as its description, and both have a creation time

#### Scenario: Open with the keyboard
- **WHEN** the user tabs to a project's link and presses Enter
- **THEN** the app goes to `/projects/<that id>`

### Requirement: Projects pagination
The next page SHALL be requested with `cursor=<next_cursor>` only when the user activates "Load more". When `next_cursor` is
`null` there SHALL be no "Load more". A failed next page SHALL show its error with Retry and keep the loaded rows.

#### Scenario: Load more
- **WHEN** the first page has `next_cursor: "c2"` and the user activates "Load more"
- **THEN** a request with `cursor=c2` is sent and its projects are added below the loaded ones

#### Scenario: Next page fails
- **WHEN** the request for the next page answers 500
- **THEN** the loaded projects stay visible, with the error and Retry below them

### Requirement: Projects list states
While the first page loads, the screen SHALL show skeleton rows. If it fails, it SHALL show the problem's detail, the request
id and Retry. With no projects, it SHALL show the setup guide instead of the table. A failed background refetch SHALL keep
the rows. The "New project" button SHALL be available in every state.

#### Scenario: First page fails
- **WHEN** the first page answers 500 with request id `req-1`
- **THEN** the screen shows the detail, `req-1` and Retry, and Retry requests the list again

#### Scenario: No projects
- **WHEN** the API returns no projects
- **THEN** the setup guide is shown with the project step as the current one

