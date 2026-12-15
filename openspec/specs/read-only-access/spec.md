# read-only-access Specification

## Purpose
What a session with the read-only key can do: the write controls it disables, how that is explained and what keeps working.
## Requirements
### Requirement: Write controls are disabled in a read-only session
Every control that sends a write request, or that opens a form or a confirmation for one, SHALL stay visible and be disabled in a
session whose access is `read_only`. Activating it with the mouse or the keyboard SHALL send no request and open nothing. This takes
precedence over the availability rules of the individual screens. In an `admin` session nothing SHALL change.

#### Scenario: No screen can write
- **WHEN** each route is opened in a read-only session and every button and switch on it is activated
- **THEN** only `GET` requests are sent, and no form or confirmation dialog opens

#### Scenario: Replay is visible but disabled
- **WHEN** a read-only user opens an event
- **THEN** "Replay" is visible and marked as disabled, and clicking it doesn't open the replay dialog

#### Scenario: Row action doesn't open the row
- **WHEN** a read-only user clicks "Replay" in a row of the deliveries list
- **THEN** nothing happens, and the delivery sheet doesn't open

#### Scenario: Admin session
- **WHEN** a user connected with the admin key opens an event and clicks "Replay"
- **THEN** the replay dialog opens as before

### Requirement: A disabled write control explains itself
A control disabled by a read-only session SHALL be able to take the focus, and SHALL show "Read-only access: this action is disabled"
in a tooltip on hover and on focus. The text SHALL also be its accessible description. A switch SHALL keep showing the real state.

#### Scenario: Keyboard user
- **WHEN** a read-only user moves the focus with Tab to "Revoke" on an endpoint
- **THEN** the button has the focus and the tooltip shows the reason

#### Scenario: Switch state
- **WHEN** a read-only user opens an active endpoint
- **THEN** the "Enabled" switch is on and disabled, and clicking it leaves it on

### Requirement: Reading works as before
A read-only session SHALL have every screen, filter, tab, "Load more", live update, delivery sheet, copy button and body download
that an admin session has. The fields of the destination form SHALL show the saved values and SHALL NOT be editable.

#### Scenario: Download a body
- **WHEN** a read-only user chooses "Download" on an event
- **THEN** the body is downloaded

#### Scenario: Destination form
- **WHEN** a read-only user opens a destination and presses Enter in the URL field
- **THEN** the field shows the saved URL, its text can't be changed, and no request is sent

### Requirement: The API has the last word
If a write is rejected with 403, the app SHALL show the API's message like any other error and SHALL keep the session.

#### Scenario: Unexpected 403
- **WHEN** a session saved as `admin` gets a 403 for a write
- **THEN** an error toast shows the problem `detail` and the request id, and the user stays connected on the same screen

