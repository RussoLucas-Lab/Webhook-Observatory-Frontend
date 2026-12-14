# project-detail Specification

## Purpose
One project's screen: loading, header, inline edit and tabs.
## Requirements
### Requirement: Project loading and not found
The screen at `/projects/<id>` SHALL load the project with `GET /api/v1/projects/<id>`, with a skeleton until it arrives.
- An id that is not a UUID SHALL show "Project not found" without any request for it.
- A 404 SHALL show "Project not found" with a link to Projects, also when older data is cached. The text SHALL NOT mention
  retention, because projects are never deleted by it.
- Another failure without data SHALL show the detail, the request id and Retry.

The project's endpoints, destinations and events SHALL NOT be requested before the project has loaded.

#### Scenario: Unknown project
- **WHEN** the API answers 404
- **THEN** "Project not found" and a link to `/projects` are shown, and no request for its endpoints is sent

#### Scenario: Malformed id
- **WHEN** a connected user opens `/projects/abc`
- **THEN** "Project not found" is shown and no request contains `abc`

#### Scenario: Server error
- **WHEN** the API answers 500 and then the user activates Retry
- **THEN** the project is requested again

### Requirement: Project header
The header SHALL show the project's name as the page's heading, its description, and an "Edit" button. The description SHALL
keep its line breaks. A long one SHALL NOT push the tabs off the screen: it SHALL scroll inside a limited height. Without a
description, no placeholder text is required.

#### Scenario: Description with line breaks
- **WHEN** the description is `Line one\nLine two`
- **THEN** the two lines are shown on separate lines

### Requirement: Inline edit
"Edit" SHALL replace the name and the description with a form holding their current values, with Save and Cancel, and the
focus on the name. The field rules of creating a project SHALL apply. Cancel SHALL restore the header without a request.
After saving or cancelling, the focus SHALL return to "Edit". A background refetch SHALL NOT change the text being edited.

#### Scenario: Cancel
- **WHEN** the user changes the name and cancels
- **THEN** the header shows the original name and no request is sent

#### Scenario: Refetch while editing
- **WHEN** the project is refetched while the form has unsaved text
- **THEN** the text is unchanged

### Requirement: Only changed fields are sent
Saving SHALL send `PATCH /api/v1/projects/<id>` with only the fields whose value differs from the one shown when the form was
opened. Clearing the description SHALL send `null`. `name` SHALL never be sent as `null`. When nothing differs, no request
SHALL be sent and the form SHALL close.

#### Scenario: Rename
- **WHEN** the user changes only the name to "Payments EU"
- **THEN** the body is `{"name":"Payments EU"}`

#### Scenario: Clear the description
- **WHEN** the user empties the description and saves
- **THEN** the body is `{"description":null}`

#### Scenario: Nothing changed
- **WHEN** the user saves without changing anything
- **THEN** no request is sent and the header is shown again

#### Scenario: Untouched name with spaces
- **WHEN** the stored name is `"Shop "` and the user changes only the description
- **THEN** the body has no `name`

### Requirement: Saving an edit
While the request runs, Save and Cancel SHALL be disabled and no second request SHALL be sent. On success, the header SHALL
show the API's response. Errors SHALL be shown in the form as when creating a project, keeping the text, with two
differences: a 404 SHALL lead to the "Project not found" state, and when there is no response the warning SHALL say that
saving again is safe.

#### Scenario: Saved
- **WHEN** the API answers 200 with the new name
- **THEN** the header and the breadcrumb show it, and the form is closed

#### Scenario: Field error
- **WHEN** the API answers 422 with `loc ["body","name"]`
- **THEN** the message is under the name and the form stays open

### Requirement: Project tabs
The screen SHALL have the tabs Endpoints, Destinations and Events, stored as `tab` in the URL (`endpoints`, `destinations`,
`events`). Endpoints SHALL be the default, and an absent or unknown value SHALL select it. Changing tab SHALL replace the
history entry and keep the other parameters. Arrow keys SHALL move the focus between tabs without selecting them. Only the
selected tab's data SHALL be requested, apart from what the setup guide needs.

#### Scenario: Deep link
- **WHEN** a connected user opens `/projects/<id>?tab=destinations`
- **THEN** the Destinations tab is selected and the endpoints table is not shown

#### Scenario: Back
- **WHEN** the user opens a project from the list, visits two tabs and presses Back
- **THEN** the projects list is shown

#### Scenario: Return from a detail
- **WHEN** the user opens an event from the Events tab and presses Back
- **THEN** the project is shown with the Events tab selected

