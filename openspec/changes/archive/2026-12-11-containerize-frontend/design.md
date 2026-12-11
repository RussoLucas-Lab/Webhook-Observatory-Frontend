## Context

The frontend is a Vite SPA (React Router browser history) that builds to static files in `dist/` (`index.html` plus
content-hashed files under `dist/assets/`, including self-hosted Geist fonts). There is no `public/` folder and no
inline script in `index.html`. Node 22 is pinned in `.nvmrc` and `package.json#engines`; the lockfile is npm.

`VITE_API_BASE_URL` is read via `import.meta.env` only to prefill the Connect screen's base URL field
(`ConnectPage`), after any previously used URL. The browser talks to the API directly with a Bearer key, so the
container never proxies API traffic.

CI (`.github/workflows/ci.yml`) has a single `check` job: `npm ci`, typecheck, lint, format:check, test, build.
The repo must stay independent of `../backend`.

## Goals / Non-Goals

**Goals:**

- One reproducible, small production image that serves the built SPA as static files, with no Node at runtime.
- Correct SPA behaviour on reload of deep links, correct caching, compression and baseline security headers.
- Non-root runtime.
- Documented build/run instructions and the CORS requirement.
- CI catches Dockerfile / nginx config breakage.

**Non-Goals:**

- Dev container / compose with Vite HMR.
- Registry push, release tagging, multi-arch builds.
- Runtime configuration injection (see Decision 4).
- Reverse-proxying the backend through nginx.

## Decisions

### 1. Multi-stage build: `node:22-alpine` → `nginxinc/nginx-unprivileged:alpine`

Build stage copies `package.json` + `package-lock.json` first and runs `npm ci` (layer cache survives source edits),
then copies the rest and runs `npm run build` (which also runs `tsc -b`, so a type error fails the image build).
Runtime stage copies only `dist/` into the nginx html root and the custom server config.

- Node 22 matches `.nvmrc`; a single source of truth avoids "works in CI, breaks in Docker" drift.
- `nginx-unprivileged` runs as uid 101 and listens on 8080 by default, so no root and no capabilities are needed.
- Alternatives: official `nginx:alpine` (runs master as root, port 80) — rejected for least privilege;
  `serve`/`vite preview` on Node — rejected, ships Node and is not a production server; distroless/static servers
  (Caddy, `busybox httpd`) — viable, but nginx is the most familiar and its SPA/caching config is well known.

### 2. nginx server config (`docker/nginx.conf`, replaces `default.conf`)

- `listen 8080;` `root /usr/share/nginx/html;`
- `location / { try_files $uri $uri/ /index.html; }` for the SPA fallback. Unknown paths therefore return
  `index.html` with 200 and the app's own 404 page renders. Missing files under `/assets/` SHALL return a real 404
  (`location /assets/ { try_files $uri =404; }`) so a stale chunk request fails visibly instead of returning HTML.
- Caching: `/assets/` → `Cache-Control: public, max-age=31536000, immutable`; `index.html` (and the fallback) →
  `Cache-Control: no-cache`, so a new deployment is picked up on next load.
- `gzip on` for text types (html, css, js, json, svg); `woff2` is already compressed and is excluded.
- Security headers (`always`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`,
  `X-Frame-Options: DENY` plus CSP `frame-ancestors 'none'`. `server_tokens off`.
  A full CSP (`script-src`, `connect-src`) is deferred: the API origin is user-editable at runtime on the Connect
  screen, so `connect-src` cannot be known at build time without breaking the app (see Q5).
- Note: nginx `add_header` in a nested `location` replaces inherited headers, so security headers must be repeated
  (or included from a snippet) in every location that adds its own `Cache-Control`.
- A `location = /healthz` returning `200` with `access_log off` for the healthcheck.

### 3. `VITE_API_BASE_URL` as a build arg

`ARG VITE_API_BASE_URL=http://localhost:8000` + `ENV` in the build stage only, before `npm run build`. Vite reads it
from the process environment. Build-time baking is acceptable because the value only prefills an editable field.
The arg never reaches the runtime stage. `.env*` files are excluded from the build context, so local `.env.local`
values never leak into the image; `.env.example` is not needed either (the arg default covers it).

### 4. Runtime config injection: out of scope

Future option: an entrypoint script that writes `/config.js` (`window.__CONFIG__ = {...}`) from env vars, loaded
before the bundle, with the app preferring it over `import.meta.env`. Not needed now; it would change app code and
the `app-bootstrap` spec.

### 5. `.dockerignore`

Exclude `node_modules`, `dist`, `coverage`, `.git`, `.github`, `.env`, `.env.*` (re-include nothing), `docs/`,
`openspec/`, `.claude/`, `.agents/`, `*.log`, `Dockerfile`, `.dockerignore`, editor folders. Keeps the context small
and secrets out. (`docs/design/` contains JS, so excluding `docs/` also avoids surprises.)

### 6. Healthcheck

`HEALTHCHECK CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1` using busybox `wget` already in the
Alpine image (no extra packages). Alternative: no Dockerfile healthcheck, leaving it to the orchestrator — rejected
because `docker ps` health status is useful for a self-hosted tool.

### 7. CI: separate `docker` job

Add a `docker` job to `ci.yml` (parallel to `check`) using `docker/setup-buildx-action` + `docker/build-push-action`
with `push: false`, `load: true` and a smoke test: run the container, `curl` `/healthz`, `/`, and a deep link such
as `/events/00000000-0000-0000-0000-000000000000` expecting 200 and HTML, and an unknown `/assets/missing.js`
expecting 404. GitHub Actions cache (`cache-from/to: type=gha`) keeps it fast. These are GitHub Actions, not npm
dependencies. Alternative: plain `docker build` step in the existing job — simpler but serialises with tests and
skips the smoke test.

## Risks / Trade-offs

- [Build-time API URL means one image per default URL] → Acceptable because the Connect field is editable and the last
  used URL is remembered; runtime injection documented as a future option.
- [CORS misconfiguration is the most likely first-run failure] → README states the container origin must be added to
  the backend's `CORS_ORIGINS`; the app already shows an "API unreachable or CORS misconfigured" banner.
- [`add_header` inheritance pitfall drops security headers on assets] → Shared snippet/include and a CI smoke check
  on headers of `/` and an asset.
- [Floating `alpine` tags change under us] → Pin major/minor tags (see Q1); optional digest pinning later.
- [`tsc -b` in the image build duplicates CI work] → Small cost; guarantees the image never ships an un-typechecked
  bundle.
- [Prettier `format:check` may try to format new files] → Verify Dockerfile/nginx conf are ignored or formatted;
  add to `.prettierignore` if needed.

## Migration Plan

Additive only. Users keep using `npm run dev`. Rollback = delete the new files and the CI job.

## Open Questions

> **Resolved 2026-12-11:** the user accepted the recommended default for every question below (Q1–Q6).

- **Q1 — Base image versions and pinning.** Recommended: `node:22-alpine` (matches `.nvmrc`) and
  `nginxinc/nginx-unprivileged:1.29-alpine` (or current stable minor), no digest pinning for now; bump alongside
  `.nvmrc`.
- **Q2 — Container port.** Recommended: 8080 (unprivileged default); docs use `-p 8080:8080`.
- **Q3 — Minimal `compose.yaml` to run the prod image.** Recommended: no; `docker run` in the README is enough and
  avoids implying a combined stack with the backend.
- **Q4 — Image name/tag convention.** Recommended: `webhook-observatory-frontend:local` in docs and CI; no registry
  naming until publishing is in scope.
- **Q5 — Content-Security-Policy.** Recommended: ship only `frame-ancestors 'none'` now; a full CSP with
  `connect-src *`-style allowance can be evaluated later.
- **Q6 — Healthcheck approach.** Recommended: dedicated `/healthz` location probed with busybox `wget` from a
  Dockerfile `HEALTHCHECK`.
