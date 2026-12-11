# container-image Specification

## Purpose
Production container image for the frontend: how it is built, served, verified in CI and documented.
## Requirements
### Requirement: Multi-stage production image
The repo SHALL provide a `Dockerfile` that builds the app in a Node Alpine stage (using `npm ci` against
`package-lock.json` and `npm run build`) and produces a final image based on an unprivileged nginx Alpine image that
contains only the built `dist/` files and the nginx configuration. The final image SHALL NOT contain Node, `npm`,
`node_modules` or application source files, and its server process SHALL run as a non-root user.

#### Scenario: Image builds from a clean checkout
- **WHEN** `docker build -t webhook-observatory-frontend:local .` is run in a clean checkout
- **THEN** the build exits with code 0

#### Scenario: Build fails on broken code
- **WHEN** the source contains a TypeScript error and the image is built
- **THEN** the image build fails in the build stage

#### Scenario: Runtime image has no Node
- **WHEN** `docker run --rm --entrypoint sh webhook-observatory-frontend:local -c "command -v node"` is run
- **THEN** the command exits non-zero and no `node_modules` or `src/` directory exists in the image

#### Scenario: Non-root process
- **WHEN** the container is running and the user of the nginx worker processes is inspected
- **THEN** no nginx process runs as uid 0

### Requirement: Static serving with SPA fallback
The container SHALL listen on port 8080 and serve the built app. Requests for paths that do not match a file SHALL
return `index.html` with status 200 so client-side routes work on reload. Requests under `/assets/` for files that do
not exist SHALL return 404 instead of `index.html`.

#### Scenario: Root loads the app
- **WHEN** the container runs with `-p 8080:8080` and a browser opens `http://localhost:8080/`
- **THEN** the app loads and shows the Connect screen (or the Events screen when a session exists)

#### Scenario: Deep link survives reload
- **WHEN** a client requests `GET /events/00000000-0000-0000-0000-000000000000` from the container
- **THEN** the response is 200 with the contents of `index.html`

#### Scenario: Missing asset is a real 404
- **WHEN** a client requests `GET /assets/does-not-exist.js`
- **THEN** the response status is 404 and the body is not `index.html`

### Requirement: Caching and compression
Responses for content-hashed files under `/assets/` SHALL carry `Cache-Control: public, max-age=31536000, immutable`.
Responses that return `index.html` (directly or via the SPA fallback) SHALL carry `Cache-Control: no-cache`. Text
responses (HTML, CSS, JavaScript, JSON, SVG) SHALL be gzip-compressed when the client sends
`Accept-Encoding: gzip`.

#### Scenario: Hashed asset is cached long-term
- **WHEN** a client requests an existing file under `/assets/`
- **THEN** the response includes `Cache-Control: public, max-age=31536000, immutable`

#### Scenario: Index is revalidated
- **WHEN** a client requests `/` or a client-side route such as `/events`
- **THEN** the response includes `Cache-Control: no-cache`

#### Scenario: JavaScript is compressed
- **WHEN** a client requests a JavaScript asset with `Accept-Encoding: gzip`
- **THEN** the response includes `Content-Encoding: gzip`

### Requirement: Baseline security headers
Every response from the container (including assets and the SPA fallback) SHALL include
`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` and a
`Content-Security-Policy` containing `frame-ancestors 'none'`, and SHALL NOT disclose the nginx version. The headers
SHALL NOT prevent the app from loading its scripts, styles and fonts or from calling an API on another origin.

#### Scenario: Headers present on index and assets
- **WHEN** a client requests `/` and an existing file under `/assets/`
- **THEN** both responses include all four security headers

#### Scenario: Server version hidden
- **WHEN** a client requests any path
- **THEN** the `Server` header, if present, does not include a version number

#### Scenario: App still connects to a cross-origin API
- **WHEN** the app is served from `http://localhost:8080` and the user connects to an API at `http://localhost:8000` whose `CORS_ORIGINS` includes `http://localhost:8080`
- **THEN** the key is validated and the app navigates past the Connect screen with no browser console errors caused by the headers

### Requirement: Build-time API base URL
The `Dockerfile` SHALL accept a `VITE_API_BASE_URL` build argument, defaulting to `http://localhost:8000`, and make it
available to the Vite build so that it prefills the Connect screen's base URL field. Local `.env` files SHALL NOT
influence the image.

#### Scenario: Custom API URL is baked in
- **WHEN** the image is built with `--build-arg VITE_API_BASE_URL=http://api.example.test:9000` and a first-time user opens the app
- **THEN** the Connect screen's base URL field is prefilled with `http://api.example.test:9000` and remains editable

#### Scenario: Default without build arg
- **WHEN** the image is built without the build argument
- **THEN** the Connect screen's base URL field is prefilled with `http://localhost:8000`

#### Scenario: Local env file is ignored
- **WHEN** a `.env.local` with a different `VITE_API_BASE_URL` exists in the working tree and the image is built without the build argument
- **THEN** the prefilled URL is `http://localhost:8000`

### Requirement: Clean build context
The repo SHALL include a `.dockerignore` that excludes at least `node_modules`, `dist`, `coverage`, `.git`, and every
`.env` / `.env.*` file from the Docker build context.

#### Scenario: Secrets stay out of the context
- **WHEN** `.env.local` exists and the image is built
- **THEN** no `.env` or `.env.*` file is present in any image layer

#### Scenario: Host build output is not reused
- **WHEN** a stale `dist/` and `node_modules/` exist on the host and the image is built
- **THEN** the image's files come from the build stage's own `npm ci` and `npm run build`

### Requirement: Container healthcheck
The image SHALL define a healthcheck that probes the running nginx over HTTP on port 8080 without installing extra
packages, so `docker ps` reports the container as healthy once it serves requests.

#### Scenario: Healthy after start
- **WHEN** the container has been running for longer than the healthcheck start period
- **THEN** `docker inspect` reports its health status as `healthy`

### Requirement: Documented container usage
`README.md` SHALL document how to build the image (including the `VITE_API_BASE_URL` build argument) and how to run
it on port 8080, and SHALL state that the backend's `CORS_ORIGINS` must include the container's origin (e.g.
`http://localhost:8080`) because the browser calls the API directly, with no shared Docker network required. No file
in the repo SHALL reference `../backend`.

#### Scenario: README covers build, run and CORS
- **WHEN** a developer reads the README container section
- **THEN** it shows a `docker build --build-arg VITE_API_BASE_URL=...` command, a `docker run -p 8080:8080 ...` command and the `CORS_ORIGINS` requirement

#### Scenario: Repo stays independent
- **WHEN** the repo is searched for `../backend` outside `openspec/` and `CLAUDE.md`
- **THEN** no container-related file contains a match

### Requirement: CI builds the image
The CI workflow SHALL build the container image on every push and pull request without pushing it to any registry,
and SHALL fail if the image build fails or if a smoke test of the running container (root, a deep link, a missing
asset and the healthcheck endpoint) does not return the expected statuses.

#### Scenario: Broken Dockerfile fails CI
- **WHEN** a commit introduces an error in the `Dockerfile` or nginx configuration
- **THEN** the CI workflow fails

#### Scenario: No registry push
- **WHEN** the CI workflow runs on any branch
- **THEN** no image is pushed and no registry credentials are required

