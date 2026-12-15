# Webhook Observatory (frontend)

Web UI for Webhook Observatory, a self-hosted developer tool that receives webhooks, stores them byte for byte and
forwards them to HTTP destinations with retries. This repository contains **only the frontend**; the API lives in a
separate FastAPI repository.

## What it does

- **Events:** every webhook the API received, byte for byte. Filter by status, endpoint, time range or external id,
  watch new ones arrive with Live, and open one to see its headers, body (JSON tree or raw) and deliveries.
- **Deliveries:** every attempt to forward an event to a destination, by status, with retries, a countdown to the next
  attempt, and the response of each one. Replay an event, or cancel a delivery that is still waiting.
- **Dashboard:** success rate, latency and a time series of deliveries, and what needs attention.
- **Projects:** create projects, endpoints (the URL that receives webhooks) and destinations (where they are
  forwarded), link them, and revoke an endpoint.

![Events](docs/screenshots/events.png)

![A delivery with its attempts](docs/screenshots/delivery.png)

![Dashboard](docs/screenshots/dashboard.png)

Stack: React, TypeScript (strict), Vite, Tailwind CSS v4, shadcn/ui, TanStack Query, React Router, Recharts, Vitest.

## Public demo

A build with `VITE_DEMO_API_KEY` and `VITE_API_BASE_URL` offers "Try the live demo": one click into a read-only session,
with "Send demo webhook" to watch deliveries, retries and dead letters live. The demo server is free and sleeps when
nobody uses it, so the first visit takes about a minute. To deploy it, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

The link to the live demo goes here once it is deployed.

## Prerequisites

- Node 22 (see `.nvmrc`) and npm.
- The backend running at `http://localhost:8000` (its own `compose.yaml`) with `CORS_ORIGINS=http://localhost:5173`.

## First run

1. Start the backend (its own `compose.yaml`) with `CORS_ORIGINS=http://localhost:5173`.
2. `npm install`, then `npm run dev`, and open `http://localhost:5173`.
3. On the Connect screen, enter the API URL (prefilled from `VITE_API_BASE_URL`) and the admin API key.
4. Open **Projects** and create a project, then an endpoint in it. The ingest URL and its token are shown **once**:
   copy them before closing the dialog.
5. Send a webhook to the ingest URL. It appears in **Events**.

## Commands

```bash
npm install
npm run dev          # Vite on http://localhost:5173
npm run build        # tsc -b && vite build
npm run preview
npm run typecheck
npm run lint
npm run format       # Prettier (format:check to verify)
npm run test         # Vitest, single run (test:watch for watch mode)
npm run gen:api      # fetch $OPENAPI_URL -> openapi.json + src/api/schema.ts
npm run check:api    # offline: schema.ts is what openapi.json generates (CI runs it)
```

## Environment

Copy `.env.example` to `.env.local` if you need to override the defaults. Never commit `.env` files.

| Variable            | Default                              | Purpose                                             |
| ------------------- | ------------------------------------ | --------------------------------------------------- |
| `VITE_API_BASE_URL` | `http://localhost:8000`              | Default API URL, prefilled on the Connect screen.   |
| `VITE_DEMO_API_KEY` | unset                                | Makes a demo build. **Public:** read-only key only. |
| `OPENAPI_URL`       | `http://localhost:8000/openapi.json` | Where `npm run gen:api` fetches the schema from.    |

## Container

The production image serves the built app with unprivileged nginx on port 8080. It contains no Node runtime or source
code.

```bash
docker build --build-arg VITE_API_BASE_URL=http://localhost:8000 -t webhook-observatory-frontend:local .
docker run --rm -p 8080:8080 webhook-observatory-frontend:local
```

Then open `http://localhost:8080`.

- **CORS:** the browser calls the API directly, so the backend's `CORS_ORIGINS` must include the container's origin,
  e.g. `http://localhost:8080`. No shared Docker network is needed.
- **Port in use:** the backend's `compose.yaml` stack may already publish 8080 (`httpbin`). Pick another host port, e.g.
  `-p 8081:8080`, and add that origin (`http://localhost:8081`) to `CORS_ORIGINS`.
- **API URL:** `VITE_API_BASE_URL` is baked in at build time (default `http://localhost:8000`). It only prefills the
  Connect screen, which stays editable. Injecting it at container start is a possible future option.

## API types

`openapi.json` and `src/api/schema.ts` are generated and must not be edited by hand. They match backend commit
`f5cae6e`, **running with `DEMO_MODE=true`**, which adds the demo routes and their `429`. To regenerate them, start the
backend in that mode and run `npm run gen:api`; a normal backend would produce a diff.

`npm run check:api` needs no backend: it checks that `src/api/schema.ts` is what the committed `openapi.json`
generates, so it finds a hand-edited file or a half-committed regeneration. It can't tell that the backend changed:
run `npm run gen:api` and look at `git diff` for that.

## Docs

- `CLAUDE.md`: project rules and conventions (authoritative).
- `docs/`: API contract, design brief, design handoff and roadmap. `docs/design/` holds the Claude Design export.
- `openspec/`: spec-driven change history.
