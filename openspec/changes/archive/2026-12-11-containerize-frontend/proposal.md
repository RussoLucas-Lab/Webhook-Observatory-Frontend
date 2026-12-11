## Why

The frontend can only be run with a local Node toolchain (`npm run dev` / `npm run preview`), which is not how a
self-hosted developer tool is usually deployed. A production container image lets users run the UI next to the
backend with a single `docker run`, without installing Node, and gives CI a way to catch packaging breakage early.

## What Changes

- Add a multi-stage `Dockerfile`: a Node (Alpine) build stage runs `npm ci` and `npm run build`; a runtime stage based
  on unprivileged nginx (Alpine) serves only the static `dist/` output. The final image contains no Node runtime,
  no `node_modules` and no source code.
- Add an nginx server config with an SPA fallback (deep links such as `/events/<id>` survive a reload), long-lived
  caching for hashed assets, `no-cache` for `index.html`, gzip compression and basic security headers that do not
  break the app.
- Accept `VITE_API_BASE_URL` as a Docker build argument. Vite bakes it into the bundle at build time; it only
  prefills the Connect screen, which stays editable, so build-time configuration is acceptable.
- Add a `.dockerignore` that keeps `node_modules`, `dist`, `coverage`, `.git`, `.env*` (except `.env.example`) and
  other local-only files out of the build context.
- Add a container healthcheck.
- Document building and running the image in the README, including the CORS requirement: the backend's
  `CORS_ORIGINS` must include the container's origin (e.g. `http://localhost:8080`). The browser calls the API
  directly, so no shared Docker network is needed.
- Extend the existing CI workflow to build the image (without pushing) so Dockerfile or nginx config breakage fails CI.

Non-goals:

- A development container or compose setup with Vite HMR.
- Pushing images to a registry or any release/tagging automation.
- Running, building or referencing the backend; the repo stays independent of `../backend`.
- Runtime configuration injection (e.g. an `env.js` written at container start). Noted in design as a future option.
- New npm dependencies.

## Capabilities

### New Capabilities

- `container-image`: production container image for the frontend — multi-stage build, nginx static serving with SPA
  fallback, caching, compression and security headers, build-time API URL, build-context hygiene, healthcheck,
  documented run instructions and a CI image build.

### Modified Capabilities

<!-- None: existing dev-toolchain requirements (npm scripts, env template, ignored secrets) are unchanged. -->

## Impact

- New files: `Dockerfile`, `.dockerignore`, nginx config (e.g. `docker/nginx.conf`).
- Changed files: `README.md` (container section), `.github/workflows/ci.yml` (image build step/job), possibly
  `.prettierignore` if nginx/Docker files need excluding.
- No application code, API usage or npm dependency changes. CI gains a Docker build (uses the runner's Docker; no
  registry credentials).
- Operators must add the container origin to the backend's `CORS_ORIGINS`.
