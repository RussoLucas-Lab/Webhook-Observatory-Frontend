# public-demo Specification

## Purpose
TBD - created by archiving change public-demo. Update Purpose after archive.
## Requirements
### Requirement: The demo is configuration
The demo features SHALL exist only in a build with a non-empty `VITE_DEMO_API_KEY` and an http(s) `VITE_API_BASE_URL`. In any other
build the app SHALL behave as if this capability didn't exist. The shell's demo features SHALL appear only while the session's base
URL is the demo's, whatever its key.

#### Scenario: Normal build
- **WHEN** the app is built without `VITE_DEMO_API_KEY`
- **THEN** Connect shows the form as before, and the top bar has no "Send demo webhook"

#### Scenario: Another instance
- **WHEN** a user of the demo build connects to their own instance
- **THEN** the top bar has no "Send demo webhook"

#### Scenario: Admin in the demo
- **WHEN** the owner connects to the demo's API with the admin key
- **THEN** "Send demo webhook" is shown, and no control is disabled

### Requirement: Entering the demo
In a demo build Connect SHALL show a primary button "Try the live demo". Activating it SHALL check the demo key with
`GET /api/v1/access`, save the session without "Remember", and open the requested location or `/events`. It SHALL enter only when the
answer is `read_only`.

#### Scenario: One click
- **WHEN** the server is awake and a visitor activates the button
- **THEN** they are on `/events` in a read-only session, stored only in `sessionStorage`

#### Scenario: Shared link
- **WHEN** a visitor opens `/dashboard` without a session and activates the button
- **THEN** they land on `/dashboard`

#### Scenario: Admin key in the build by mistake
- **WHEN** the demo key answers `{"access": "admin"}`
- **THEN** no session is saved, and the screen says that the demo isn't available

### Requirement: Waking up the demo server
In a demo build Connect SHALL request the demo's `/health` when it opens, and again 5 s after each failure until it answers 200. While it
isn't ready, after 3 s, the screen SHALL explain that the server sleeps and needs about a minute. The button SHALL be usable
meanwhile: the app SHALL then enter by itself once the server is ready.

#### Scenario: Pressed while sleeping
- **WHEN** the server doesn't answer and the visitor activates the button
- **THEN** the button says "Starting the demo server…", and when `/health` answers 200 the demo opens without another click

#### Scenario: Request that hangs
- **WHEN** the first `/health` request has had no answer for 3 s
- **THEN** the explanation is shown, and no second request is sent while the first one is pending

#### Scenario: Database still waking up
- **WHEN** `/health` answers 503
- **THEN** the server counts as not ready, and `/health` is requested again 5 s later

### Requirement: Demo not available
If the server isn't ready after 3 minutes, or the demo key is rejected, the screen SHALL say "The demo isn't available right now." with
a "Try again" button and a link to the repository, and SHALL stop polling until "Try again" is activated.

#### Scenario: No answer
- **WHEN** `/health` has failed for 3 minutes
- **THEN** the message is shown and no more requests are sent

#### Scenario: Try again
- **WHEN** the visitor activates "Try again" and the server answers 200
- **THEN** the demo opens

### Requirement: Sending a demo webhook
In a demo session the top bar SHALL have a "Send demo webhook" menu with "Delivered at once" (`success`), "Fails, then recovers"
(`recovers`) and "Ends as dead letter" (`dead_letter`), each with a short explanation. Choosing one SHALL send `POST /demo/webhooks`
with that scenario and then open the new event with Live on. Only one request SHALL run at a time. It SHALL be available in a read-only session.

#### Scenario: Follow a recovery
- **WHEN** a visitor chooses "Fails, then recovers"
- **THEN** the body is `{"scenario": "recovers"}`, the new event opens, and its status goes from "In progress" to "Succeeded" without a reload

#### Scenario: Double activation
- **WHEN** the request is pending and the visitor opens the menu again
- **THEN** no second request is sent

#### Scenario: Live was paused
- **WHEN** Live is paused and the visitor chooses a scenario
- **THEN** Live is on when the event opens

### Requirement: Demo limits are explained
When `POST /demo/webhooks` answers 429, a toast SHALL say "Too many demo webhooks." and how long to wait, taken from `Retry-After`:
in seconds below one minute and otherwise in minutes, rounded up. The visitor SHALL stay on the same screen. Any other error SHALL use the normal error toast.

#### Scenario: Limit per minute
- **WHEN** the answer is 429 with `Retry-After: 40`
- **THEN** the toast says "Too many demo webhooks. Try again in 40 s."

#### Scenario: Limit per hour
- **WHEN** the answer is 429 with `Retry-After: 1350`
- **THEN** the toast says "Too many demo webhooks. Try again in 23 min."

#### Scenario: Demo data missing
- **WHEN** the answer is 503
- **THEN** the normal error toast shows the API's `detail`

