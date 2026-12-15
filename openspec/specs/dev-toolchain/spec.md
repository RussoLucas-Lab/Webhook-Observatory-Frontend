# dev-toolchain Specification

## Purpose
TBD - created by archiving change bootstrap-frontend. Update Purpose after archive.
## Requirements
### Requirement: Standard npm scripts
The project SHALL use npm and SHALL define the scripts `dev`, `build`, `lint`, `typecheck`, `test` and `gen:api` in
`package.json`. `test` SHALL run the suite once and exit (no watch mode). `lint` SHALL fail on any ESLint warning or
error.

#### Scenario: Clean checkout passes all checks
- **WHEN** a developer runs `npm ci` followed by `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` on a clean checkout
- **THEN** every command exits with code 0 and `build` writes the production bundle to `dist/`

#### Scenario: Dev server
- **WHEN** a developer runs `npm run dev`
- **THEN** Vite serves the app on `http://localhost:5173`

#### Scenario: Test command does not watch
- **WHEN** `npm run test` is run in a terminal
- **THEN** Vitest runs all tests once and exits with a non-zero code if any test fails

### Requirement: Strict TypeScript with path alias
Application code SHALL compile under TypeScript `strict` mode (including `noUncheckedIndexedAccess`) and SHALL
resolve the `@/` import prefix to `src/` in the type checker, the Vite build and Vitest.

#### Scenario: Alias resolves everywhere
- **WHEN** a module under `src/` imports another module as `@/lib/utils`
- **THEN** `typecheck`, `build` and `test` all resolve the import without errors

#### Scenario: Strictness violation fails typecheck
- **WHEN** code reads an array element by index and uses it without a `undefined` check
- **THEN** `npm run typecheck` reports an error

### Requirement: Tailwind and shadcn configured dark-only
The project SHALL use Tailwind CSS and a shadcn/ui configuration (`components.json`) with CSS variables, the `@/`
aliases and primitives located in `src/components/ui`. The app SHALL render in a single dark theme with no light
theme and no theme switcher.

#### Scenario: shadcn CLI targets the right folders
- **WHEN** a developer runs `npx shadcn@latest add button`
- **THEN** the component is written to `src/components/ui/button.tsx` and imports `cn` from `@/lib/utils`

#### Scenario: Dark only
- **WHEN** the app is opened in a browser whose OS preference is light
- **THEN** the page still renders with the dark theme variables and `color-scheme: dark`

### Requirement: Generated and external files are excluded from tooling
ESLint, Vitest and Tailwind source scanning SHALL ignore `dist/`, `coverage/`, `docs/design/`
and (for ESLint) the generated `src/api/schema.ts`.

#### Scenario: Design bundle does not affect lint
- **WHEN** `npm run lint` runs while `docs/design/` contains JavaScript files
- **THEN** no file from that folder is linted

### Requirement: Environment template and ignored secrets
The repo SHALL include `.env.example` defining `VITE_API_BASE_URL=http://localhost:8000`, and `.gitignore` SHALL
ignore `.env` and every `.env.*` file except `.env.example`, plus `node_modules`, `dist` and `coverage`.
`VITE_API_BASE_URL` SHALL be typed in `ImportMetaEnv`.

#### Scenario: Local env file is not tracked
- **WHEN** a developer creates `.env.local` with an API key and runs `git status`
- **THEN** the file does not appear as untracked

#### Scenario: Example file is tracked
- **WHEN** `git status` is run after the bootstrap
- **THEN** `.env.example` appears as a trackable file

### Requirement: Bootstrap preserves existing repository content
Scaffolding SHALL NOT modify or delete `docs/`, `CLAUDE.md`, `openspec/` (other than this change and
`openspec/config.yaml`), `.claude/` or `docs/design/`, and SHALL NOT reference `../backend`
from code, scripts or config.

#### Scenario: Protected paths unchanged
- **WHEN** the bootstrap tasks are complete
- **THEN** `git diff` and a file listing show the protected paths with the same content as before the change

### Requirement: Project context recorded for OpenSpec
`openspec/config.yaml` SHALL contain a `context:` block summarising the stack, commands, project structure and key
conventions from `CLAUDE.md`, and naming `CLAUDE.md` as authoritative.

#### Scenario: Instructions include project context
- **WHEN** `openspec instructions proposal --change <any> --json` is run
- **THEN** the returned `context` field contains the stack summary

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

