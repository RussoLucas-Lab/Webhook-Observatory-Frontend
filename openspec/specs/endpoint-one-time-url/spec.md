# endpoint-one-time-url Specification

## Purpose
The dialog that shows a new endpoint's ingest URL and token once, and where the token must never be.
## Requirements
### Requirement: One-time dialog
After an endpoint is created, a blocking dialog "Copy your ingest URL" SHALL show:
- a warning that the token will never be shown again
- the complete ingest URL as returned by the API, and the complete token, each selectable and with its own copy button
- a `curl` example for that URL, with a copy button

When a copy fails, the dialog SHALL say so in visible text and ask to select the text and copy it by hand. The initial focus
SHALL be on the button that copies the ingest URL.

#### Scenario: Copy the URL
- **WHEN** the endpoint was created and the user activates "Copy ingest URL"
- **THEN** the clipboard has exactly the response's `ingest_url`

#### Scenario: Clipboard not available
- **WHEN** the browser rejects the copy
- **THEN** a visible message asks to copy by hand, and the complete URL can be selected

#### Scenario: Enter pressed twice
- **WHEN** the user submits the form with Enter and presses Enter again after the dialog opens
- **THEN** the dialog is still open

### Requirement: Explicit close
The dialog SHALL close only with "I've copied it", which SHALL always be enabled. Escape and clicks outside SHALL NOT close it,
and it SHALL have no other close control. From the moment the create request is sent until the dialog closes, navigation inside
the app, including Back, SHALL be blocked, and the browser SHALL be asked to confirm a reload or closing the tab. Afterwards,
neither SHALL remain. A 401 SHALL still lead to Connect.

#### Scenario: Attempts to dismiss
- **WHEN** the user presses Escape, clicks outside the dialog, and then goes Back
- **THEN** the dialog is still open with the same URL, and the app is at the same address

#### Scenario: Confirmed
- **WHEN** the user activates "I've copied it"
- **THEN** the dialog closes, and going Back works as usual

#### Scenario: Key rejected while creating
- **WHEN** the create request answers 401
- **THEN** the app goes to Connect

### Requirement: Token never kept
The token and the ingest URL SHALL exist only in the state of the open dialog. They SHALL NOT be, at any time, in the query
cache, the mutation cache, `localStorage`, `sessionStorage`, the address, the history state, a toast or the console. After the
dialog closes they SHALL NOT be anywhere in the app, and no control SHALL offer to show them again.

The signature secret SHALL NOT remain in the mutation cache after its request settles, whether it succeeded or failed.

#### Scenario: Caches while the dialog is open
- **WHEN** the one-time dialog is open
- **THEN** no entry of the query cache or the mutation cache, and no web storage, contains the token

#### Scenario: After closing
- **WHEN** the user closes the dialog and opens the new endpoint's screen
- **THEN** the page doesn't contain the token, apart from its 8-character prefix

#### Scenario: Secret after an error
- **WHEN** creating an endpoint with a secret answers 422
- **THEN** no entry of the mutation cache contains the secret

### Requirement: Curl example
The example SHALL be a `POST` with a small JSON body that works when it is pasted in a POSIX shell. When the endpoint was
created with a secret, the example SHALL compute the HMAC-SHA256 signature of the body and send it in the endpoint's signature
header, with a placeholder where the user writes the secret. The secret itself SHALL NOT be shown. Values SHALL be quoted so
that the shell doesn't interpret them.

#### Scenario: Unsigned
- **WHEN** the endpoint has no secret
- **THEN** the example has the complete ingest URL and no signature header

#### Scenario: Signed
- **WHEN** the endpoint was created with the secret `s3cr3t` and the header `X-Hub-Signature-256`
- **THEN** the example sends `X-Hub-Signature-256` with a computed signature, and doesn't contain `s3cr3t`

#### Scenario: Header with shell characters
- **WHEN** the signature header is ``X-$a`b'c``
- **THEN** pasting the example sends that exact header name and runs nothing else

