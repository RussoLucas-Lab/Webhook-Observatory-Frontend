## ADDED Requirements

### Requirement: Offline check of the generated API types
`npm run check:api` SHALL generate the types from the committed `openapi.json` and compare them with `src/api/schema.ts`, ignoring
line endings. It SHALL NOT use the network or write files. When they differ it SHALL exit with a non-zero code and say to run
`npm run gen:api`. CI SHALL run it. It doesn't check that the backend's schema is still the same.

#### Scenario: In sync
- **WHEN** `npm run check:api` runs on a clean checkout, without the backend
- **THEN** it exits with code 0 and `git status` shows no change

#### Scenario: Edited by hand
- **WHEN** a line of `src/api/schema.ts` was changed by hand
- **THEN** the command exits with a non-zero code and names `npm run gen:api`
