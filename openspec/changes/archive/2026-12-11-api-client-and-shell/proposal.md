## Why

P0 and P1 gave us a bootstrapped app, generated API types, tokens and UI atoms, but nothing talks to the API yet and
there is no frame for screens to live in. Every later phase (events, deliveries, dashboard, setup screens) needs the
same authenticated, typed access to `/api/v1`, the same error and 401 behaviour, and the same shell, so this has to
land once, correctly, before any data screen (roadmap phase P2).

## What Changes

- **API client** (`src/api/client.ts`): fetch wrapper that prefixes the session base URL, sends
  `Authorization: Bearer <key>` on `/api/v1/**`, sends/accepts JSON, rejects trailing slashes, encodes query params
  (`+` as `%2B`), reads `X-Request-ID` from every response, and tells **network errors** (no response) apart from
  **HTTP errors**.
- **Problem helpers** (`src/api/problem.ts`): parse `ProblemDetail` / `ValidationProblemDetail` (generated types)
  into a typed `ApiError` (`status`, `title`, `detail`, `requestId`, `fieldErrors` from `errors[].loc`), plus a
  `NetworkError` type and a helper that maps field errors onto `react-hook-form` fields.
- **Query layer**: query-key factory, retry policy (never retry 4xx), global `QueryCache`/`MutationCache` error
  handling: any 401 → clear key → `/connect` with "Session key rejected"; network error → global non-blocking
  "API unreachable" banner that clears on the next successful response.
- **Error toasts** with `sonner` (approved): problem `detail` plus a copyable Request ID.
- **Session**: key + base URL store; `localStorage` when "Remember on this device" is checked, `sessionStorage`
  otherwise; Disconnect clears both (decision 5). Route guard for every screen except `/connect`.
- **Health**: public `GET /health` polled every 20 s (ok / database unavailable / unreachable).
- **Connect screen** at `/connect`: base URL (prefilled from `VITE_API_BASE_URL`), admin key with reveal, live health
  for the typed URL, validate with `GET /api/v1/projects?limit=1`, distinct 401 and network/CORS messages, Remember
  checkbox.
- **App shell**: collapsible sidebar (Events, Deliveries, Dashboard, Projects — decision 1; Foundations link only in
  dev builds), top bar with breadcrumbs, health indicator, Live toggle ("updated Ns ago", shared context lists will
  consume), and a settings menu with Disconnect.
- **Routes**: `/connect`, `/events`, `/events/:id`, `/deliveries`, `/deliveries/:id`, `/dashboard`, `/projects`,
  `/projects/:id`, `/endpoints/:id`, `/destinations/:id`, catch-all 404; `/` redirects to `/events`. Screens that
  later phases build render a placeholder inside the shell.
- **Name resolution**: cached project → endpoints/destinations lists to map `endpoint_id` / `destination_id` to names,
  falling back to the short id.
- The P0 placeholder page at `/` is removed. **BREAKING** (internal only): `/` no longer renders the placeholder.

Non-goals: events, deliveries, dashboard, projects/endpoints/destinations screens and their data views (P3–P10);
the Deliveries nav dead-letter count (needs `stats/overview`, belongs with P6); websockets.

## Capabilities

### New Capabilities
- `api-client`: typed fetch client, `ApiError` / `NetworkError`, problem parsing and `loc` → field mapping, query
  keys, retry policy, global 401 / network handling, error toasts with Request ID.
- `session`: API key + base URL storage (remember vs session), route guard, disconnect, health polling.
- `connect-screen`: the Connect screen and its validation flow and error variants.
- `app-shell`: layout, sidebar navigation, top bar (breadcrumbs, health, Live toggle, settings/disconnect), global
  unreachable banner, route table, placeholder and 404 pages, Live context.
- `name-resolution`: id → name lookup for endpoints and destinations from cached project lists.

### Modified Capabilities
- `app-bootstrap`: the root route no longer renders the placeholder page (it redirects to `/events` inside the
  shell); the app tree adds the toast host; the smoke test targets the new routing instead of the placeholder.

## Impact

- **Code**: new `src/api/{client,problem,query-keys,errors,health}.ts`, `src/api/hooks/*`, `src/features/session`,
  `src/features/connect`, `src/routes/{router,layouts}`, `src/components/shell/*`; `src/api/query-client.ts`,
  `src/App.tsx`, `src/test/render.tsx` change; `src/features/placeholder` is removed.
- **Dependencies**: add `sonner`, `react-hook-form`, `zod`, `@hookform/resolvers` (all pre-approved). shadcn
  primitives added via CLI: `input`, `label`, `checkbox`, `dropdown-menu`, `sidebar` (pulls `sheet`, `separator`),
  `breadcrumb`, `sonner`.
- **API**: `GET /health`, `GET /api/v1/projects`, `GET /api/v1/projects/{id}/endpoints`,
  `GET /api/v1/projects/{id}/destinations`. No backend change.
- **Local dev** needs the backend with `CORS_ORIGINS=http://localhost:5173`; without it the Connect screen shows the
  CORS hint, which is the intended behaviour.
