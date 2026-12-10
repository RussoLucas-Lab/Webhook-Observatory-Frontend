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

## API types

`openapi.json` and `src/api/schema.ts` are generated and must not be edited by hand. They match backend commit
`b21b7cd`. To regenerate them, start the backend and run `npm run gen:api`.

## Docs

- `CLAUDE.md`: project rules and conventions (authoritative).
- `docs/`: API contract, design brief, design handoff and roadmap. `docs/design/` holds the Claude Design export.
- `openspec/`: spec-driven change history.
