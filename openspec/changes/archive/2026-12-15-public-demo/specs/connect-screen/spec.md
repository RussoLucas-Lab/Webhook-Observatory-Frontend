## ADDED Requirements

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
