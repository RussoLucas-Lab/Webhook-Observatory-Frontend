# endpoint-create Specification

## Purpose
Creating an endpoint from a project: the action, the form, its field rules, the request and its errors.
## Requirements
### Requirement: New endpoint action
The project's screen SHALL show a "New endpoint" button at the right of the tabs while the Endpoints tab is selected. It SHALL
open a dialog with these fields, all with visible labels and help text:
- "Name", required
- "Signature secret", optional, hidden as it is typed, with a control to show it
- "Signature header", with `X-Signature` as its initial value
- "Event id header", optional, explained as the header that identifies repeated webhooks

The initial focus SHALL be on the name. Cancel, the close button and Escape SHALL close the dialog and discard everything
typed, including the secret. A click outside SHALL NOT close it.

#### Scenario: Only on its tab
- **WHEN** the user selects the Destinations or the Events tab
- **THEN** there is no "New endpoint" button at the right of the tabs

#### Scenario: Discarded
- **WHEN** the user types a name and a secret, cancels, and opens the dialog again
- **THEN** no request was sent, the name and the secret are empty, and the signature header is `X-Signature`

### Requirement: Endpoint field rules
Every form that edits an endpoint SHALL apply these rules before sending:
- Name: trimmed, then 1 to 120 Unicode code points.
- Header names: trimmed, then 1 to 100 characters of the HTTP token alphabet (letters, digits and ``!#$%&'*+-.^_`|~``).
- The event id header SHALL differ from the signature header, ignoring case, also when there is no secret.
- Signature secret: at most 255 code points and no control characters. It SHALL NOT be trimmed.

An invalid field SHALL show its message under it, linked to the input for assistive technology, and no request SHALL be sent.
The list of header names that the API rejects as sensitive SHALL NOT be repeated in the app: the API's message is shown.

#### Scenario: Same header
- **WHEN** the signature header is `X-Signature` and the event id header is `x-signature`
- **THEN** the event id header shows an error and no request is sent

#### Scenario: Invalid header name
- **WHEN** a header name is `X Event Id` or `X-Event-Id:`
- **THEN** that field shows an error and no request is sent

#### Scenario: Secret with spaces
- **WHEN** the secret is `" abc "`
- **THEN** it is sent with both spaces

### Requirement: Creating an endpoint
Submitting the form SHALL send one `POST /api/v1/projects/<id>/endpoints` with `name`, `signature_secret`, `signature_header` and
`event_id_header`. An empty secret and an empty event id header SHALL be sent as `null`. On success the form SHALL close, the
one-time dialog SHALL open, and the project's endpoints SHALL be requested again.

While the request runs, the submit button SHALL be disabled, the dialog SHALL NOT be closable, and a second submit SHALL NOT
send another request. After the one-time dialog closes, the user SHALL be on the same tab of the project, and the focus SHALL
return to the element that opened the form or, if it is gone, to the selected tab.

#### Scenario: Request body
- **WHEN** the user creates " orders " with the event id header `X-Event-Id` and no secret
- **THEN** the body is `{"name":"orders","signature_secret":null,"signature_header":"X-Signature","event_id_header":"X-Event-Id"}`

#### Scenario: Double click
- **WHEN** the user double-clicks "Create"
- **THEN** exactly one POST is sent

#### Scenario: First endpoint from the guide
- **WHEN** the user creates the project's first endpoint from the setup guide in the Endpoints tab
- **THEN** the one-time dialog stays open although the guide is replaced by the table, and the table shows the new endpoint

### Requirement: Endpoint create errors
Errors SHALL be shown inside the form, without a toast, keeping what was typed:
- A 422 whose `errors[].loc` is a form field SHALL show its message under that field and move the focus there. Without a
  matching field, a banner SHALL show the `detail` and the messages.
- Any other status except 401 SHALL show the `detail` and the request id in a banner.
- When there is no usable response, a warning SHALL say that the endpoint may have been created and that, if it appears in the
  list, its URL can't be recovered, so it should be revoked and another one created. The project's endpoints SHALL be requested
  again.

#### Scenario: Sensitive header
- **WHEN** the API answers 422 with `loc ["body","event_id_header"]`
- **THEN** its message is under the event id header, which has the focus, and the form stays open

#### Scenario: No response
- **WHEN** the request fails without a response
- **THEN** the form shows the warning, the one-time dialog isn't shown, and the project's endpoints are requested again

