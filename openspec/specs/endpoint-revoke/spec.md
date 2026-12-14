# endpoint-revoke Specification

## Purpose
Revoking an endpoint: the confirmation, the read-only state and the conflicts it causes.
## Requirements
### Requirement: Revoke confirmation
"Revoke" SHALL open a confirmation that says that it can't be undone, that the ingest URL will answer 404, and that existing events
and queued deliveries are kept. The confirm button SHALL be enabled only when the user has typed the endpoint's name, with the
same case, ignoring spaces around it. If the name has no visible characters, the token prefix SHALL be asked for instead. Enter
SHALL confirm only when the text matches.

#### Scenario: Wrong name
- **WHEN** the endpoint is "orders" and the user types "Orders" or "order"
- **THEN** "Revoke endpoint" is disabled, and Enter sends no request

#### Scenario: Right name
- **WHEN** the user types "orders"
- **THEN** "Revoke endpoint" is enabled

#### Scenario: Opened again
- **WHEN** the user types the name, dismisses the dialog and opens it again
- **THEN** the input is empty

### Requirement: Revoking
Confirming SHALL send one `POST /api/v1/endpoints/<id>/revoke`. While it runs, the dialog SHALL NOT be closable. On success it SHALL
close, the screen SHALL show the revoked state, and the focus SHALL move to the page's heading.

A failure SHALL be shown in the dialog with its request id. When there is no response, the dialog SHALL say that revoking again is
safe, and the endpoint SHALL be requested again. A 404 SHALL show "Endpoint not found".

#### Scenario: Revoked
- **WHEN** the user confirms and the API answers 200
- **THEN** exactly one POST was sent, the badge reads "Revoked", and the project's endpoints table shows it as revoked

#### Scenario: No response
- **WHEN** the request fails without a response, and the refetched endpoint is still active
- **THEN** the dialog stays open with the warning

### Requirement: Revoked state
A revoked endpoint's screen SHALL be read-only. A banner SHALL say that it is revoked and since when, that its ingest URL answers
404, and that this can't be undone. The ingest URL, the cards, the linked destinations and the recent events SHALL still be shown,
but the screen SHALL NOT have the switch, "Revoke", or any action to change the signature, the deduplication or the links, not
even disabled ones.

#### Scenario: Read-only
- **WHEN** the endpoint "legacy" of EXPLORE §12 is opened
- **THEN** the banner is shown, and there is no switch and no "Revoke", "Set secret", "Change", "Remove", "Link destination" or
  "Unlink" control

### Requirement: Revoked meanwhile
When a change, a link or an unlink answers 409, any open dialog of the endpoint SHALL close, a toast SHALL show the problem's
`detail` and the request id, and the endpoint SHALL be requested again, so that the revoked state explains the rest. The app SHALL
branch on the status and not on the text.

#### Scenario: Conflict in a dialog
- **WHEN** the user saves a new secret and the API answers 409 "Endpoint is revoked and cannot be changed."
- **THEN** the dialog closes, the toast shows that text, and after the refetch the screen is read-only with the banner

#### Scenario: Conflict when linking
- **WHEN** linking a destination answers 409
- **THEN** the toast shows the detail, and after the refetch "Link destination" is gone

