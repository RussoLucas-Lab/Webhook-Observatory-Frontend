# connect-screen Specification

## Purpose
TBD - created by archiving change api-client-and-shell. Update Purpose after archive.
## Requirements
### Requirement: Connect form
`/connect` SHALL render a centred, minimal screen with the product mark, "Webhook Observatory", the one-line
description "Receive, store and forward webhooks with retries. Connect to your instance.", and a form with: "API base
URL" (prefilled with the last used base URL, else `VITE_API_BASE_URL`, else `http://localhost:8000`), "Admin API key"
(password input with a Show/Hide toggle that has an accessible name and `aria-pressed`), a "Remember on this device"
checkbox, and a primary "Connect" button. All inputs SHALL be labelled and keyboard reachable. The form SHALL use
`react-hook-form` + `zod`: the base URL MUST be an `http` or `https` URL and the key MUST be non-empty.

#### Scenario: Prefill
- **WHEN** no base URL was used before and `VITE_API_BASE_URL` is `http://localhost:8000`
- **THEN** the base URL field contains `http://localhost:8000` and the key field is empty

#### Scenario: Reveal key
- **WHEN** the user activates "Show"
- **THEN** the key input switches to plain text and the toggle reads "Hide"

#### Scenario: Invalid URL
- **WHEN** the user submits base URL `localhost:8000`
- **THEN** an inline field error is shown and no request is sent

### Requirement: Live health before connecting
The screen SHALL check `GET /health` for the base URL in the field (debounced about 500 ms after typing stops, and
polled like the shell while valid) and show a status dot plus text: "API healthy · <host>", "Database unavailable ·
<host>", "API unreachable · <host>", or "Checking…".

#### Scenario: Healthy
- **WHEN** `/health` for the typed URL answers 200
- **THEN** the screen shows "API healthy" with the host in monospace and the ok status colour

#### Scenario: Unreachable
- **WHEN** `/health` fails with a network error
- **THEN** the screen shows "API unreachable" with the danger colour

### Requirement: Key validation
Submitting SHALL validate the key with `GET /api/v1/access` using the typed credentials (not the stored session), excluded from
global 401 handling and toasts. The Connect button SHALL be disabled and show a pending state while the request runs. On 200 the
session SHALL be saved with the returned access, per the Remember checkbox, and the user SHALL be sent to the originally requested
location or `/events`.

#### Scenario: Success
- **WHEN** the API answers 200
- **THEN** the session is saved and the user lands on `/events` (or the saved deep link)

#### Scenario: Read-only key
- **WHEN** the API answers 200 with `{"access": "read_only"}`
- **THEN** the session is saved with access `read_only`

#### Scenario: Double submit
- **WHEN** the user presses Enter twice quickly
- **THEN** only one validation request is sent

### Requirement: Distinct error messages
The screen SHALL show a danger banner "Session key rejected (401). Check the admin API key." on 401; a warning banner
"API unreachable, CORS isn't configured, or the server failed. Make sure this origin (`<window origin>`) is listed in
`CORS_ORIGINS`." on a network error; and for any other error status a danger banner with the problem `detail` and a
copyable request id. When the user arrives after a 401 elsewhere (reason `rejected`), the 401 banner SHALL show before
any submit. Editing either field SHALL clear a submit error.

#### Scenario: Wrong key
- **WHEN** validation answers 401
- **THEN** the 401 banner shows, the session is not saved, and focus moves to the key field

#### Scenario: CORS not configured
- **WHEN** validation fails with a network error
- **THEN** the warning banner shows with `CORS_ORIGINS` and the current origin in monospace

#### Scenario: Arrived after rejection
- **WHEN** the session was cleared with reason `rejected` and Connect renders
- **THEN** the "Session key rejected" banner is visible

### Requirement: Own instance in a demo build
In a demo build the Connect form SHALL be behind a "Connect to your own instance" button with `aria-expanded`, closed at first and
open after a rejected session. While it is closed, its fields and its health line SHALL NOT be shown and its base URL SHALL NOT be
checked. Once open it SHALL work as in any other build. The screen's description SHALL be "Receive, store and forward webhooks with retries."

#### Scenario: First visit
- **WHEN** a visitor opens Connect in a demo build while the server sleeps
- **THEN** the form is closed and "API unreachable" isn't shown

#### Scenario: Open the form
- **WHEN** the user activates "Connect to your own instance"
- **THEN** the form is shown, with its health line, and connecting works as in a normal build

#### Scenario: Rejected session
- **WHEN** the session was cleared with reason `rejected` and Connect renders
- **THEN** the form is open and the "Session key rejected" banner is visible

