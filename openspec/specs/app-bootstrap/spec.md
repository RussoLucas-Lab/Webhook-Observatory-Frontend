# app-bootstrap Specification

## Purpose
TBD - created by archiving change bootstrap-frontend. Update Purpose after archive.
## Requirements
### Requirement: App renders through router and query providers
The app entry SHALL mount a React tree that wraps all routes in a single TanStack Query `QueryClientProvider` and a
React Router browser router.

#### Scenario: Placeholder page at root
- **WHEN** a user opens `http://localhost:5173/` with `npm run dev` running
- **THEN** a placeholder page shows the product name "Webhook Observatory" as a heading on the dark theme

#### Scenario: Placeholder shows configured API URL
- **WHEN** `VITE_API_BASE_URL` is set (or defaults from `.env.example`)
- **THEN** the placeholder page displays that URL in monospace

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
that wraps components in a fresh `QueryClient` and an in-memory router.

#### Scenario: Smoke test
- **WHEN** `npm run test` runs
- **THEN** a test rendering the placeholder page with the shared helper finds the "Webhook Observatory" heading and passes

