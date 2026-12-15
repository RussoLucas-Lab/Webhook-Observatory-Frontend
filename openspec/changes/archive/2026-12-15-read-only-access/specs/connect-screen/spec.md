## MODIFIED Requirements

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
