## 1. Confirm decisions

- [x] 1.1 Confirm answers to design Q1–Q6 (base image tags, port 8080, no compose file, `webhook-observatory-frontend:local` tag, minimal CSP, `/healthz` healthcheck) or apply the recommended defaults

## 2. Build context and Dockerfile

- [x] 2.1 Add `.dockerignore` excluding `node_modules`, `dist`, `coverage`, `.git`, `.github`, `.env`, `.env.*`, `docs/`, `openspec/`, `.claude/`, `.agents/`, logs and editor folders
- [x] 2.2 Add `Dockerfile` build stage on `node:22-alpine`: copy `package.json` + `package-lock.json`, `npm ci`, copy sources, `ARG`/`ENV VITE_API_BASE_URL` (default `http://localhost:8000`), `npm run build`
- [x] 2.3 Add runtime stage on `nginxinc/nginx-unprivileged` (Alpine): copy `dist/` to the html root and the nginx config, `EXPOSE 8080`, keep the default non-root user
- [x] 2.4 Add a `HEALTHCHECK` that probes `http://127.0.0.1:8080/healthz` with busybox `wget` (interval, timeout, start period, retries set)

## 3. nginx configuration

- [x] 3.1 Add `docker/nginx.conf` server block: `listen 8080`, `server_tokens off`, `location /` with `try_files $uri $uri/ /index.html` and `Cache-Control: no-cache`
- [x] 3.2 Add `location /assets/` with `try_files $uri =404` and `Cache-Control: public, max-age=31536000, immutable`
- [x] 3.3 Add security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, CSP `frame-ancestors 'none'`, all `always`) via a shared snippet so every location that sets `Cache-Control` still sends them
- [x] 3.4 Enable gzip for HTML, CSS, JS, JSON and SVG; add `location = /healthz` returning 200 with access logging off

## 4. Local verification

- [x] 4.1 Build the image with and without `--build-arg VITE_API_BASE_URL=...` and confirm both succeed
- [x] 4.2 Run the container with `-p 8080:8080` and verify with `curl -I`: `/` and `/events/<uuid>` return 200 HTML with `no-cache`; an existing asset returns the immutable cache header and gzip; `/assets/does-not-exist.js` returns 404; security headers on `/` and an asset; no nginx version in `Server`
- [x] 4.3 Verify the image has no `node`, `node_modules`, `src/` or `.env*` files, and nginx workers do not run as root
- [x] 4.4 Verify `docker inspect` reports `healthy`, and that the Connect screen prefills the build-arg URL and connects to a backend whose `CORS_ORIGINS` includes `http://localhost:8080` without console errors
  - Verified on `http://127.0.0.1:5173` instead of port 8080 (used by the backend stack's `httpbin`): `healthy`, default prefill, no console errors on the Connect screen, and the user confirmed signing in against the real backend. The build-arg URL was checked in the built bundle.

## 5. CI

- [x] 5.1 Add a `docker` job to `.github/workflows/ci.yml` using `docker/setup-buildx-action` and `docker/build-push-action` (`push: false`, `load: true`, GHA cache)
- [x] 5.2 Add a smoke-test step that runs the image and asserts statuses for `/healthz`, `/`, a deep link and a missing asset, then stops the container

## 6. Documentation and checks

- [x] 6.1 Add a "Container" section to `README.md`: build command with `--build-arg VITE_API_BASE_URL`, `docker run -p 8080:8080` command, the `CORS_ORIGINS` note (include `http://localhost:8080`; browser calls the API directly, no shared network), build-time nature of the URL and runtime injection as a future option
- [x] 6.2 Ensure `npm run format:check` passes with the new files (add to `.prettierignore` if needed) and that no new file references `../backend`
- [x] 6.3 Run `npm run typecheck`, `npm run lint` and `npm run test` and confirm they pass
