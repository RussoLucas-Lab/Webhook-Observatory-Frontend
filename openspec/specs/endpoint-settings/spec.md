# endpoint-settings Specification

## Purpose
The signature verification and deduplication of an endpoint, and how changes to them are saved.
## Requirements
### Requirement: Signature card
The card "Signature verification" SHALL say whether webhooks are verified, from `has_signature_secret`:
- **Without a secret:** "Not signed", that any request to the URL is accepted, and the action "Set secret".
- **With a secret:** "Signed", the signature header in monospace, that the secret can't be shown, and the actions "Change" and
  "Remove".

Nothing SHALL suggest that the secret can be read.

#### Scenario: Signed endpoint
- **WHEN** the endpoint "orders" of EXPLORE §12 is shown
- **THEN** the card shows "Signed", `X-Signature`, "Change" and "Remove"

#### Scenario: Unsigned endpoint
- **WHEN** the endpoint "refunds (sandbox)" is shown
- **THEN** the card shows "Not signed" and "Set secret", and no "Remove"

### Requirement: Setting and changing the signature
"Set secret" and "Change" SHALL open a dialog with the secret, always empty at first, and the current signature header. The
secret SHALL be required when the endpoint has none. When it has one, an empty secret SHALL keep it, and the dialog SHALL say so.
It SHALL also say that a change applies at once, so that webhooks signed with another secret are rejected with a 401.

#### Scenario: Set
- **WHEN** an unsigned endpoint gets the secret `s3cr3t` and the header isn't changed
- **THEN** the body is `{"signature_secret":"s3cr3t"}`, and the card then shows "Signed"

#### Scenario: Only the header
- **WHEN** the endpoint is signed and the user changes only the header to `X-Hub-Signature-256`
- **THEN** the body is `{"signature_header":"X-Hub-Signature-256"}`

#### Scenario: Equal to the event id header
- **WHEN** the event id header is `X-Event-Id` and the user sets the signature header to `x-event-id`
- **THEN** the field shows an error and no request is sent

### Requirement: Removing the secret
"Remove" SHALL ask for confirmation, explaining that any request to the ingest URL will be accepted without a signature.
Confirming SHALL send `{"signature_secret":null}`. No other action SHALL send `null` for the secret when changing an endpoint.

#### Scenario: Confirmed
- **WHEN** the user confirms and the API answers 200
- **THEN** the body was `{"signature_secret":null}` and the card shows "Not signed"

#### Scenario: Dismissed
- **WHEN** the user dismisses the confirmation
- **THEN** no request is sent

### Requirement: Deduplication card
The card "Deduplication" SHALL show the event id header in monospace, or "Off", and explain that a repeated id on this endpoint is
stored once. "Change" SHALL open a dialog with that header. Leaving it empty SHALL turn deduplication off, and the dialog SHALL
say so.

#### Scenario: Turn off
- **WHEN** the event id header is `X-Event-Id`, the user empties it and saves
- **THEN** the body is `{"event_id_header":null}` and the card shows "Off"

#### Scenario: Turn on
- **WHEN** deduplication is off and the user saves `X-Shopify-Webhook-Id`
- **THEN** the body is `{"event_id_header":"X-Shopify-Webhook-Id"}`

### Requirement: Only changed endpoint fields are sent
Every save SHALL send `PATCH /api/v1/endpoints/<id>` with only the fields that differ from the values shown when the dialog was
opened. `name`, `status` and `signature_header` SHALL never be sent as `null`. When nothing differs, no request SHALL be sent
and the dialog SHALL close.

#### Scenario: Nothing changed
- **WHEN** the user opens "Change" on a signed endpoint and saves without typing
- **THEN** no request is sent and the dialog closes

#### Scenario: Secret not mentioned
- **WHEN** the user saves only the event id header of a signed endpoint
- **THEN** the body has no `signature_secret`

### Requirement: Saving endpoint settings
While a save runs, the dialog's buttons SHALL be disabled, it SHALL NOT be closable, and no second request SHALL be sent. On
success the dialog SHALL close, the screen SHALL show the API's response, and the focus SHALL return to the card's action, or to
another one of the same card if that one is gone.

Errors SHALL be shown in the dialog as when creating an endpoint, keeping what was typed, except:
- no response: the warning SHALL say that saving again is safe
- 404: "Endpoint not found" SHALL be shown
- 409: as defined for revoked endpoints

#### Scenario: Server's field error
- **WHEN** the API answers 422 with `loc ["body","signature_header"]`
- **THEN** the message is under the signature header and the dialog stays open

#### Scenario: Older read in progress
- **WHEN** a GET of the endpoint started before the PATCH is answered after it
- **THEN** the screen keeps the PATCH's values

