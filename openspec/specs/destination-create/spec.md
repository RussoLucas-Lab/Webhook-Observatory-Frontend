# destination-create Specification

## Purpose
Creating a destination from a project: the action, the form, its field rules, the request and its errors.
## Requirements
### Requirement: New destination action
The project's screen SHALL show a "New destination" button at the right of the tabs while the Destinations tab is selected. It
SHALL open a dialog with these fields, all with visible labels and help text:
- "Name" and "URL", required
- "Timeout (ms)", with `10000` as its initial value, and "Max attempts", with `5`
- "Auth header name" and "Auth header value", optional. The value SHALL be hidden as it is typed, with a control to show it.

The initial focus SHALL be on the name. Cancel, the close button and Escape SHALL close the dialog and discard everything
typed, including the auth header value. A click outside SHALL NOT close it.

#### Scenario: Only on its tab
- **WHEN** the user selects the Endpoints or the Events tab
- **THEN** there is no "New destination" button at the right of the tabs

#### Scenario: Discarded
- **WHEN** the user fills every field, cancels, and opens the dialog again
- **THEN** no request was sent, the timeout is `10000`, the maximum is `5`, and the other fields are empty

### Requirement: Destination field rules
Every form that edits a destination SHALL apply these rules before sending:
- Name: trimmed, then 1 to 120 Unicode code points.
- URL: trimmed, then 1 to 2048 code points.
- Timeout: a whole number from 1000 to 30000. Max attempts: a whole number from 1 to 10.
- Auth header name: trimmed, then 1 to 100 characters of the HTTP token alphabet.
- Auth header value: at most 4096 code points and no control characters. It SHALL NOT be trimmed.
- For a destination without an auth header, the name and the value SHALL be given together or both left empty.

An invalid field SHALL show its message under it, linked to the input for assistive technology, and no request SHALL be sent.
The server's other URL rules and the header names it reserves SHALL NOT be repeated in the app: the API's message is shown.

#### Scenario: Timeout out of range
- **WHEN** the timeout is `999`, `30001`, `1.5`, `1e4` or empty
- **THEN** the field shows an error with the range and no request is sent

#### Scenario: Half an auth header
- **WHEN** a new destination has the header name `Authorization` and no value
- **THEN** the value shows an error and no request is sent

#### Scenario: Pasted URL
- **WHEN** the URL is `" https://hooks.example.com/billing "`
- **THEN** it is sent without the spaces

#### Scenario: URL the server would reject
- **WHEN** the URL is `ftp://example.com`
- **THEN** the request is sent, and the API's message is shown under the URL

### Requirement: Creating a destination
Submitting the form SHALL send one `POST /api/v1/projects/<id>/destinations` with `name`, `url`, `timeout_ms`, `max_attempts` and
`auth_header`, which SHALL be `null` without a header. The timeout and the maximum SHALL be sent as numbers.

While the request runs, the button SHALL say "Checking DNS…", with a text that this can take about 3 s. It SHALL NOT send a
second request, and the dialog SHALL NOT be closable. On success:
- the dialog SHALL close and a toast SHALL say that the destination was created and has to be linked to an endpoint
- the project's destinations SHALL be requested again
- the user SHALL stay on the same tab, with the focus on the element that opened the form or, if it is gone, on the selected tab

The auth header value SHALL NOT stay in any cache once the request has ended, whatever the result.

#### Scenario: Request body
- **WHEN** the user creates " Billing " with the URL `https://hooks.example.com/billing` and changes nothing else
- **THEN** the body is
  `{"name":"Billing","url":"https://hooks.example.com/billing","timeout_ms":10000,"max_attempts":5,"auth_header":null}`

#### Scenario: With an auth header
- **WHEN** the header name is `Authorization` and the value is `Bearer abc`
- **THEN** the body has `"auth_header":{"name":"Authorization","value":"Bearer abc"}`

#### Scenario: Double click
- **WHEN** the user double-clicks "Create"
- **THEN** exactly one POST is sent

#### Scenario: First destination
- **WHEN** the user creates the project's first destination from the setup guide in the Destinations tab
- **THEN** the table with the new destination replaces the guide, and the Destinations tab has the focus

### Requirement: Destination create errors
Errors SHALL be shown inside the form, without a toast, keeping what was typed:
- A 422 whose `errors[].loc` is a form field, `["body","auth_header","name"]` and `["body","auth_header","value"]` included, SHALL
  show its message under that field and move the focus there. Without a matching field, a banner SHALL show the `detail` and the
  messages.
- Any other status except 401 SHALL show the `detail` and the request id in a banner.
- When there is no usable response, a warning SHALL say that the destination may have been created and to check the list before
  trying again, and the project's destinations SHALL be requested again.

#### Scenario: Host not resolved
- **WHEN** the API answers 422 with `loc ["body","url"]` and the message "host could not be resolved"
- **THEN** that message is under the URL, which has the focus, and the form stays open

#### Scenario: Reserved header
- **WHEN** the API answers 422 with `loc ["body","auth_header","name"]`
- **THEN** its message is under the auth header name

#### Scenario: No response
- **WHEN** the request fails without a response
- **THEN** the form shows the warning and the project's destinations are requested again

