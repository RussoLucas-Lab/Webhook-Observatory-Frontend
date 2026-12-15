# session Specification

## Purpose
TBD - created by archiving change api-client-and-shell. Update Purpose after archive.
## Requirements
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

### Requirement: Remember on this device
Saving a session with remember checked SHALL write it to `localStorage` and remove it from `sessionStorage`; with
remember unchecked it SHALL write to `sessionStorage` and remove it from `localStorage`. The API key SHALL NOT be
written anywhere else (no cookies, no URL, no logs).

#### Scenario: Remember unchecked
- **WHEN** the user connects with remember unchecked
- **THEN** the session is in `sessionStorage` only, and closing the tab forgets the key

#### Scenario: Remember checked
- **WHEN** the user connects with remember checked
- **THEN** the session is in `localStorage` only

### Requirement: Disconnect and rejection
Clearing the session SHALL remove it from both storages, clear the TanStack Query cache, and record a reason:
`disconnected` (user action) or `rejected` (401). The last used base URL (not the key) SHALL be kept in `localStorage`
to prefill Connect.

#### Scenario: Disconnect
- **WHEN** the user chooses Disconnect
- **THEN** both storages no longer hold the key, cached data is gone, and Connect is prefilled with the last base URL
  and an empty key field

#### Scenario: Rejected
- **WHEN** the session is cleared because of a 401
- **THEN** the reason `rejected` is available to the Connect screen

### Requirement: Route guard
Every route except `/connect` SHALL require a session. Without one the user SHALL be redirected to `/connect`, and the
originally requested location SHALL be kept so a successful connect returns there. `/connect` with a session SHALL
redirect to `/events`.

#### Scenario: Deep link without session
- **WHEN** a user without a session opens `/deliveries/abc`
- **THEN** they see Connect, and after connecting they land on `/deliveries/abc`

#### Scenario: Connect while connected
- **WHEN** a connected user opens `/connect`
- **THEN** they are redirected to `/events`

### Requirement: Health polling
The app SHALL poll the public `GET /health` of the session base URL every 20 seconds while the shell is mounted (and
not in a hidden tab), and expose a derived health state: `ok` (200), `degraded` (503, database unavailable),
`unreachable` (network error) or `unknown` (first load pending). Health SHALL NOT require the API key.

#### Scenario: Database down
- **WHEN** `/health` answers 503
- **THEN** the health state is `degraded`

#### Scenario: Poll cadence
- **WHEN** the shell has been mounted for 40 seconds
- **THEN** `/health` has been requested about three times (initial plus two polls)

