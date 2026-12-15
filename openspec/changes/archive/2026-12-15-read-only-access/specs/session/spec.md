## MODIFIED Requirements

### Requirement: Session store
The app SHALL keep the session (`baseUrl`, `apiKey`, `access`) in a single store readable outside React and from React via a hook.
`access` SHALL be `admin` or `read_only`; a stored session without a valid one SHALL be read as `admin`. The base URL SHALL be
normalised by trimming whitespace and trailing slashes. On startup the store SHALL load a session from `localStorage` first, then
`sessionStorage`.

#### Scenario: Restored on reload
- **WHEN** a session was saved with "Remember on this device" and the page reloads
- **THEN** the user is still connected, with the same access, and no Connect screen is shown

#### Scenario: Base URL normalised
- **WHEN** a session is saved with base URL ` http://localhost:8000/ `
- **THEN** the stored base URL is `http://localhost:8000`

#### Scenario: Session from an earlier version
- **WHEN** the stored session has a base URL and a key but no access
- **THEN** the user is still connected, as `admin`
