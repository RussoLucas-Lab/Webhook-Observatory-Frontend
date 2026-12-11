# Webhook Observatory (frontend)

Web UI for Webhook Observatory, a self-hosted developer tool that receives webhooks, stores them byte for byte and
forwards them to HTTP destinations with retries. This repository contains **only the frontend**; the API lives in a
separate FastAPI repository.

Stack: React, TypeScript (strict), Vite, Tailwind CSS v4, shadcn/ui, TanStack Query, React Router, Recharts, Vitest.

## Prerequisites

- Node 22 (see `.nvmrc`) and npm.
- The backend running at `http://localhost:8000` (its own `compose.yaml`) with `CORS_ORIGINS=http://localhost:5173`.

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
```

## Environment

Copy `.env.example` to `.env.local` if you need to override the defaults. Never commit `.env` files.

| Variable            | Default                              | Purpose                                           |
| ------------------- | ------------------------------------ | ------------------------------------------------- |
| `VITE_API_BASE_URL` | `http://localhost:8000`              | Default API URL, prefilled on the Connect screen. |
| `OPENAPI_URL`       | `http://localhost:8000/openapi.json` | Where `npm run gen:api` fetches the schema from.  |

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
`b21b7cd`. To regenerate them, start the backend and run `npm run gen:api`.

## Docs

- `CLAUDE.md`: project rules and conventions (authoritative).
- `docs/`: API contract, design brief, design handoff and roadmap. `docs/design/` holds the Claude Design export.
- `openspec/`: spec-driven change history.
