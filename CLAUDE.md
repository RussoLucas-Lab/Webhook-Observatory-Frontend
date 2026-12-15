# CLAUDE.md — Webhook Observatory (frontend)

Web UI for **Webhook Observatory**, a self-hosted developer tool that receives webhooks, stores them byte for byte, and forwards them to HTTP destinations with retries. This repo is **only the frontend**; the API is a separate FastAPI repo.

Everything in this repo (code, comments, commits, docs, UI copy) is in **English**.

## Repository context

```
webhook_observatory/        ← plain folder, NOT a git repo
├── backend/                ← separate git repo (FastAPI). READ-ONLY for you.
└── frontend/               ← this repo
```

- You may **read** `../backend` (when it's available, e.g. via `--add-dir`) to check API behaviour. Never edit, commit or run write commands there.
- This repo must build and run **without** `../backend`: never import or reference files from it in code, scripts or config.
- Run every command from `frontend/`.

## Source documents (read before working on a feature)

| File | What it is |
|---|---|
| `docs/EXPLORE_RESULT.md` | API contract: endpoints, data shapes, states, errors, sample data. **Copy** of the backend's `docs/EXPLORE_RESULT.md`. |
| `docs/CLAUDE_DESIGN_PROMPT.md` | Design brief: screens, status system, patterns, scope. |
| Claude Design (via MCP) | Visual source of truth for layout and styling. |
| `openapi.json` | Snapshot of the backend schema, used to generate types. |

If these sources disagree: the **running API / `openapi.json`** wins for data shapes, **Claude Design** wins for visuals, and **the design brief** wins for behaviour and scope. Report any mismatch instead of guessing.

## Stack

- React + TypeScript (strict) + Vite
- Tailwind CSS + **shadcn/ui** (components live in `src/components/ui`; add them with the shadcn CLI, don't hand-copy them), lucide-react icons
- TanStack Query for server state; React Router for routing
- `openapi-typescript` for API types; Recharts for charts
- Vitest + Testing Library for tests
- Approved extras: `sonner` (toasts), `react-hook-form` + `zod` + `@hookform/resolvers` (forms), `@fontsource/geist-sans` + `@fontsource/geist-mono` (fonts, self-hosted)

Ask before adding any dependency that isn't listed here.

## Commands

Use the package manager whose lockfile exists in the repo (npm by default).

```bash
npm install
npm run dev          # Vite on http://localhost:5173
npm run build
npm run lint
npm run typecheck
npm run test
npm run gen:api      # fetch $OPENAPI_URL (default http://localhost:8000/openapi.json) → openapi.json + src/api/schema.ts
```

Before saying a task is done: `typecheck`, `lint` and `test` must pass.

## Environment

- `VITE_API_BASE_URL`: default API URL, prefilled on the Connect screen (`http://localhost:8000`).
- Local dev needs the backend running (its own `compose.yaml`) with `CORS_ORIGINS=http://localhost:5173`.
- Never commit `.env` files or API keys.

## Project structure (target)

```
src/
  api/          # schema.ts (generated, do not edit), client.ts, problem.ts, query keys, hooks per resource
  components/
    ui/         # shadcn primitives
    common/     # StatusBadge, IdChip, Timestamp, Countdown, JsonViewer, KeyValueTable, FilterBar, LoadMore, EmptyState
  features/     # dashboard, events, deliveries, projects, endpoints, destinations, connect
  lib/          # formatting (bytes, durations, dates), status mapping, utils
  routes/       # router definition and layouts
  styles/       # tokens (CSS variables) and globals
docs/
```

## API rules

- **Generated types:** `src/api/schema.ts` comes from `openapi.json` via `npm run gen:api`. Never edit it by hand. Commit both files. Use the generated types for request bodies, responses **and errors**.
- **Errors** (RFC 9457, `application/problem+json`) use the generated `ProblemDetail` and `ValidationProblemDetail` schemas.
  - `src/api/problem.ts` only adds helpers: parsing, a typed `ApiError` and mapping `errors[].loc` (e.g. `["body","url"]`, `["path","destination_id"]`) to form fields.
  - Branch on `status`, never on message text. There are no custom error codes.
  - A 422 `detail` is not always generic: show it when there's no field to attach it to.
- **Auth:** every `/api/v1/**` call sends `Authorization: Bearer <key>`.
  - Validate a key with `GET /api/v1/access`; it says `admin` or `read_only`, and the session keeps it.
  - Anything that writes, or opens something that writes, uses `WriteButton` / `WriteSwitch` (`features/session/write-access.tsx`), so a read-only session disables it.
  - Any 401 → clear the key and go to Connect.
  - `/health` is public.
- **Request ID:** read `X-Request-ID` from every response; show it (copyable) in error toasts.
- **Network errors** (no response) mean "API unreachable or CORS misconfigured". Show a banner; don't treat them as 500.
- **No trailing slashes** in paths.
- **Pagination:** cursor based, `{ items, next_cursor }`, `limit` 1–200 (default 50). There are no totals, no page numbers and no "previous". Use "Load more" / infinite queries.
- **Timestamps:** API returns UTC ISO strings with `Z`. Filters (`from`, `to`) must include an offset; send `Z`, and URL-encode `+`.
- **IDs** are UUIDs. Resolve `endpoint_id` / `destination_id` to names client-side from cached project lists; fall back to the short id.
- **Polling, no websockets:**
  - non-terminal delivery/event detail: about 2 s
  - lists in "Live" mode: 3–5 s
  - health: 15–30 s
  - stop polling a delivery once it's terminal (`succeeded`, `dead_letter`, `cancelled`)
- **Retention:** data older than 7 days (default) is deleted, so a previously valid id can return 404. Show the "removed by retention" state.

## Public demo

- A build with `VITE_DEMO_API_KEY` and an http(s) `VITE_API_BASE_URL` is a demo build. `src/features/demo/config.ts` is
  the only place that reads them; without the key the app must behave as if the demo didn't exist.
- **`VITE_` variables are public.** Only the backend's read-only key may go there; the entry refuses an `admin` key.
- Shell demo features use `useIsDemo()` (the session is on the demo's API), whatever the key.
- `POST /demo/webhooks` is the one write a read-only session can do, so it isn't a `WriteButton`.
- `openapi.json` is generated from a backend with `DEMO_MODE=true`.
- `public/_headers` must match `docker/security-headers.conf` (a test checks it). Deployment: `docs/DEPLOYMENT.md`.

## Domain gotchas (don't get these wrong)

- **Delivery status:** `pending`, `processing`, `retry_scheduled`, `succeeded`, `dead_letter`, `cancelled`.
  - **Paused** is derived: `pending`/`retry_scheduled` with a `disabled` destination. The API doesn't flag it.
  - Show a `next_attempt_at` countdown only for `retry_scheduled` (and for `pending` when not paused).
- **Event `delivery_summary.overall_status`:** `no_deliveries`, `failed`, `in_progress`, `succeeded`, `cancelled`.
  - The first match wins: any `dead_letter` → `failed`; else any open → `in_progress`; else any `succeeded` → `succeeded`; else `cancelled`.
  - A failed event **stays `failed`** after a successful replay. Show a "recovered" marker when `by_status.succeeded > 0`.
  - With the `delivery_status` filter, events can enter or leave the list between pages or polls. Merge by id.
- **Stats:** `/stats/overview` and `/stats/timeseries`.
  - Filters are one `endpoint_id` **or** one `destination_id`; there is no project filter.
  - `success_rate`, `latency_ms.avg` and `latency_ms.p95` can be `null`.
  - Timeseries buckets are zero-filled; the first and last can be partial; the maximum is 744 buckets.
  - Deliveries are counted by their current status.
- **Cancel** is allowed only for `pending` / `retry_scheduled`; other states return 409.
- **Replay is not idempotent:** each call creates a delivery. Disable the button while the request is in flight.
  - The destination must be active and in the event's project; it doesn't need to be linked.
- **Endpoint token and `ingest_url` appear only in the create response.** Show them once in a blocking dialog and never store them.
- **Revoke** is irreversible: confirm by typing the endpoint name. Any PATCH on a revoked endpoint returns 409.
- **PATCH semantics:**
  - only send changed fields
  - `signature_secret: null` removes the secret; omit it to keep it
  - `auth_header: null` removes it
  - send `url` only if it changed (it triggers a server-side DNS check, which can take about 3 s; show a pending state)
- **Secrets are write-only:** `has_signature_secret` and `has_auth_header` are flags; values never come back.
- **Event body:** exactly one of `body` / `body_base64` is non-null; `""` is an empty body. Bodies can be up to 1 MiB, so render lazily.
  - Download through `GET /events/{id}/body` with fetch + blob (it needs the auth header, so a plain link won't work).
- `[REDACTED]` values in headers and query are intentional: style them, don't hide them.
- Unknown `error_code` / `dead_letter_reason` strings must still render.

## UI conventions

- **Dark theme only.** Dense developer-tool style. Colour means status, not decoration.
- **Tokens:** colours, radii and spacing come from CSS variables in `src/styles` (shadcn style), including a status token set. No hard-coded hex values in components.
- **One `StatusBadge`** maps every status (delivery, attempt, endpoint, destination, event rollup) to colour + icon + label. Never style statuses ad hoc.
- **Monospace** for IDs, URLs, headers, JSON, HTTP and error codes. IDs are shown as the first 8 characters plus a copy button.
- **Times:** relative, with absolute UTC in a tooltip.
- **Every data view** has loading (skeleton), empty, error and 404 states.
- **Destructive actions** use confirmation dialogs that explain the consequence.
- **Accessibility:** keyboard reachable, visible focus, labelled inputs, sufficient contrast on dark surfaces.

## Implementing from Claude Design

- Use the design to decide layout, hierarchy, spacing and states. Rebuild it with shadcn components and tokens; don't paste generated markup or one-off styles.
- If the design needs data the API doesn't provide, stop and tell me. Don't fake it in production code.
- Mock data for stories/tests comes from section 12 of `docs/EXPLORE_RESULT.md`.

## Workflow

- I develop with SDD: specify first, then implement. For anything bigger than a small fix, propose a short plan (files, components, API calls) and wait for my OK before writing code.
- Work in small, reviewable increments: one screen or component at a time.
- Add tests for formatting helpers, status mapping, the API client and error handling, and key interactions (replay, cancel, revoke, the one-time token dialog).
- Don't commit unless I ask. Commit messages use Conventional Commits.
- When the backend contract changes: run `npm run gen:api`, fix type errors, update `docs/EXPLORE_RESULT.md` from the backend copy, and note the backend commit it matches in the README.
