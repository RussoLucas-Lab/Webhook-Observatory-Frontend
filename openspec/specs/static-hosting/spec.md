# static-hosting Specification

## Purpose
TBD - created by archiving change public-demo. Update Purpose after archive.
## Requirements
### Requirement: Same security headers on the static host
The build output SHALL include a `_headers` file that gives every response the security headers of the container image, with the same
values. An automated test SHALL fail when the two definitions differ.

#### Scenario: Definitions differ
- **WHEN** a header is changed in `docker/security-headers.conf` and not in `public/_headers`
- **THEN** the test fails and names the header

#### Scenario: Deployed site
- **WHEN** a client requests `/` on the deployed site
- **THEN** the response has `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and `Content-Security-Policy` with those values

### Requirement: Deep links and missing assets
On the static host a path that matches no file SHALL return the app with status 200, so that client-side routes work on reload. A
missing file under `/assets/` SHALL return 404 and not the app.

#### Scenario: Deep link
- **WHEN** a client requests `/events/00000000-0000-0000-0000-000000000000`
- **THEN** the response is 200 with the app's `index.html`

#### Scenario: Missing asset
- **WHEN** a client requests `/assets/does-not-exist.js`
- **THEN** the response status is 404

### Requirement: Documented deployment
`docs/DEPLOYMENT.md` SHALL describe the build settings, the environment variables, the `CORS_ORIGINS` that the backend needs, how to
rotate the demo key, and a checklist to run on the deployed site. It SHALL warn that `VITE_` variables are public and that the admin
key must never be in one.

#### Scenario: New deployment
- **WHEN** a developer follows the guide with a working demo backend
- **THEN** the deployed site opens the demo, and every step of the checklist passes

