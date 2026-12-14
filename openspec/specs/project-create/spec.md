# project-create Specification

## Purpose
The New project dialog, the field rules of a project and what happens after creating one.
## Requirements
### Requirement: New project dialog
"New project" SHALL open a dialog with a required "Name" and an optional, multi-line "Description", both with visible labels.
- The initial focus SHALL be on the name, and Enter in it SHALL submit.
- Cancel, the close button and Escape SHALL close the dialog and discard the text. A click outside SHALL NOT close it.
- After closing, the focus SHALL return to the element that opened it.

#### Scenario: Outside click
- **WHEN** the user has typed a name and clicks outside the dialog
- **THEN** the dialog stays open with the text

#### Scenario: Cancel
- **WHEN** the user types a name, cancels, and opens the dialog again
- **THEN** no request was sent and both fields are empty

### Requirement: Project field rules
Both project forms (create and edit) SHALL apply the same rules before sending:
- The name SHALL be trimmed, and then have 1 to 120 characters, counted as Unicode code points.
- A description that is empty or has only whitespace SHALL be sent as `null`. Any other description SHALL be sent as typed,
  including its line breaks, without a length limit.

An invalid field SHALL show its message under it, linked to the input for assistive technology, and no request SHALL be sent.

#### Scenario: Blank name
- **WHEN** the name has only spaces and the user submits
- **THEN** the name shows an error and no request is sent

#### Scenario: Longest name
- **WHEN** the name is 120 emoji of one code point each
- **THEN** the form accepts it, and with 121 it shows an error

#### Scenario: Empty description
- **WHEN** the user creates "Shop" without a description
- **THEN** the request body is `{"name":"Shop","description":null}`

### Requirement: Creating a project
Submitting the dialog SHALL send one `POST /api/v1/projects`. On success the dialog SHALL close and the app SHALL go to the
new project's screen without a loading state for its name.

While the request runs, the submit button SHALL be disabled, the dialog SHALL NOT be closable, and a second submit SHALL NOT
send another request.

#### Scenario: Created
- **WHEN** the API answers 201
- **THEN** the app is at `/projects/<new id>` and shows the project's name

#### Scenario: Double click
- **WHEN** the user double-clicks "Create"
- **THEN** exactly one POST is sent

### Requirement: Create errors
Errors SHALL be shown inside the dialog, without a toast, and the typed text SHALL be kept.
- A 422 whose `errors[].loc` is a form field SHALL show its message under that field and move the focus there.
- A 422 without a matching field SHALL show the problem's `detail` and the messages in a banner.
- Any other status except 401 SHALL show the `detail` in a banner. Banners SHALL include the request id when there is one.
- When there is no response, a warning SHALL say that the project may or may not have been created, and the list SHALL be
  requested again.

#### Scenario: Field error
- **WHEN** the API answers 422 with `loc ["body","name"]`
- **THEN** its message is under the name, the name has the focus, and no toast is shown

#### Scenario: Error without a field
- **WHEN** the API answers 422 with `loc ["body","other"]`
- **THEN** a banner shows the `detail` and that message

#### Scenario: No response
- **WHEN** the request fails without a response
- **THEN** the dialog stays open with the text and the warning, and the projects list is requested again

