# app-bootstrap Specification

## Purpose
TBD - created by archiving change bootstrap-frontend. Update Purpose after archive.
## Requirements
### Requirement: App renders through router and query providers
The app entry SHALL mount a React tree that wraps all routes in a single TanStack Query `QueryClientProvider`, the
tooltip provider, the toast host and a React Router browser router. The root path SHALL lead to the Events screen
inside the app shell (or to Connect when there is no session); the P0 placeholder page SHALL no longer exist.

#### Scenario: Root without a session
- **WHEN** a user without a session opens `http://localhost:5173/` with `npm run dev` running
- **THEN** the Connect screen shows the product name "Webhook Observatory" on the dark theme

#### Scenario: Root with a session
- **WHEN** a connected user opens `/`
- **THEN** they are redirected to `/events` inside the app shell

#### Scenario: Connect shows configured API URL
- **WHEN** `VITE_API_BASE_URL` is set (or defaults from `.env.example`) and no base URL was used before
- **THEN** the Connect screen's base URL field is prefilled with that URL

### Requirement: Query devtools in development only
TanStack Query devtools SHALL be available when running `npm run dev` and SHALL NOT be included in the production
build.

#### Scenario: Dev build shows devtools
- **WHEN** the app runs under `npm run dev`
- **THEN** the TanStack Query devtools toggle is present

#### Scenario: Production bundle excludes devtools
- **WHEN** `npm run build` completes
- **THEN** no file in `dist/` contains the devtools package code

### Requirement: Test harness for components
The project SHALL provide a Vitest + Testing Library setup with jsdom, `jest-dom` matchers and a shared render helper
that wraps components in a fresh `QueryClient` (configured with the app's retry policy and global error handlers, but
no retry delays), the tooltip provider and an in-memory router, plus a helper to stub `fetch` responses (status,
JSON or problem body, headers such as `X-Request-ID`, or a network failure) and a helper to seed or clear the session.

#### Scenario: Smoke test
- **WHEN** `npm run test` runs
- **THEN** a test rendering the app routes at `/` without a session finds the "Webhook Observatory" heading on
  Connect and passes

#### Scenario: Fetch stub
- **WHEN** a test stubs `GET /api/v1/projects` to answer 401 with `X-Request-ID: req-1`
- **THEN** client code under test receives that response without any real network access

