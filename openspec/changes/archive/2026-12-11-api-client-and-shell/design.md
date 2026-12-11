## Context

P0 left a single placeholder route, a bare `QueryClient` (`src/api/query-client.ts`, only
`refetchOnWindowFocus: false`), generated types in `src/api/schema.ts` (including `ProblemDetail`,
`ValidationProblemDetail`, `FieldError`, `HealthResponse`) and a test helper `renderWithProviders`. P1 added tokens,
`StatusBadge`, `IdChip`, `Banner`, `ErrorState`, `NotFoundState`, `CopyButton`, skeletons and the dev-only
`/_foundations` route. shadcn primitives so far: badge, button, skeleton, toggle, toggle-group, tooltip.

The API has one static admin key, no login/whoami endpoint, RFC 9457 errors with no custom codes, `X-Request-ID` as
the only exposed header, and a public `/health` that returns only `{"status":"ok"}` or 503. An unhandled 500 has no
CORS headers, so the browser reports it as a network error (EXPLORE_RESULT §2, handoff M9).

Visual source: `docs/design/project/Webhook Observatory.dc.html` (sidebar, top bar, Connect overlay). Behaviour source:
the brief §6, §7.1, §8 and handoff §6 decisions (1: Events first, landing `/events`; 5: key storage; dependency
approvals; M10: Foundations dev-only).

## Goals / Non-Goals

**Goals:**
- One typed, testable path for every API call, with consistent error types and global 401/network behaviour.
- A session model that honours decision 5 and never leaks the key.
- A Connect screen and shell that match the prototype and the brief, with every later screen just a route element.
- Infrastructure later lists need: Live context, query keys, name resolution, toasts.

**Non-Goals:**
- Any real data screen (events, deliveries, dashboard, setup) — placeholders only.
- Deliveries nav dead-letter badge (needs `stats/overview`; lands with P6 per decision 2).
- Websockets, offline support, multiple saved connections.

## Decisions

### D1. Thin in-house fetch wrapper, typed with generated schema types
`request<T>(method, path, { query, body, signal, parseAs, credentials })` in `src/api/client.ts`; resource hooks
(`src/api/hooks/*`) annotate `T` with `components["schemas"][...]`. **Alternative:** `openapi-fetch` gives
path-level typing for free, but it is not on the approved dependency list (open question Q1). The wrapper is small and
keeps error semantics fully ours. Paths are asserted (`/`-prefixed, no trailing slash) and throw in all builds since
that is a programming error. The base URL and key are read from the session store at call time; Connect passes
explicit `credentials` instead.

### D2. Two error classes, branch on type and status
`ApiError` (has a response: `status`, `title`, `detail`, `instance`, `requestId`, `fieldErrors`) and `NetworkError`
(no response, wraps the cause). `AbortError` passes through untouched so TanStack cancellation stays silent. Error
bodies are parsed defensively: try JSON; accept it as a problem if it has numeric `status` and string `detail`;
otherwise synthesise `{ title: statusText, detail: "The server returned an unexpected error." }`. `fieldErrors` keeps
`location` (`body`/`query`/`path`) separate from `path` so form mapping (`toFormErrors(err, knownFields, rename?)`)
can decide what is attachable; unmatched errors are returned for a form-level message alongside `detail` (CLAUDE.md:
a 422 `detail` is not always generic).

### D3. Session as an external store, not React state
`src/features/session/session-store.ts` holds `{ session: { baseUrl, apiKey } | null, reason }` with
`subscribe/getSnapshot` and `useSession()` via `useSyncExternalStore`. The client and the query cache need it outside
React, and a module store avoids context wiring in tests (reset helper exported for tests). Storage key
`wo.session` in `localStorage` (remember) or `sessionStorage` (not), writing one always removes the other; the last
base URL is kept in `localStorage` under `wo.lastBaseUrl` (not secret) to prefill Connect. **Alternative:** React
context only — rejected because the 401 handler lives in `QueryCache.onError`.

### D4. Global error handling in the QueryClient caches
`createQueryClient()` (replacing the bare singleton; also used by the test helper) wires `QueryCache` and
`MutationCache` `onError`:
- `ApiError` 401 and not `meta.skipAuthRedirect` → `sessionStore.clear("rejected")` → `queryClient.clear()`. The
  route guard reacts to the store change and redirects to `/connect`; no imperative `router.navigate` is needed, so
  the cache module does not import the router.
- `NetworkError` → `connectivity.markUnreachable()`; `QueryCache.onSuccess` / `MutationCache.onSuccess` →
  `markReachable()`.
- Mutation errors (not 401, `meta.errorToast !== false`) → `toastApiError(err)`.
Retry: `failureCount < 2 && (isNetworkError(e) || (isApiError(e) && e.status >= 500))`; mutations `retry: false`.
`meta` is typed by augmenting TanStack's `Register` interface.

### D5. Connect validation bypasses the global handlers
A `useMutation` calls `GET /api/v1/projects?limit=1` with explicit credentials and
`meta: { skipAuthRedirect: true, errorToast: false }`; the screen maps the result itself (401 → danger banner,
`NetworkError` → CORS warning banner with `window.location.origin`, other → `detail` + request id). Only on success is
the session saved. `isPending` disables the button (no double submits).

### D6. Health as a query keyed by base URL
`useHealth(baseUrl)` → `queryKeys.health(baseUrl)`, `refetchInterval: 20_000`, `retry: false`, mapped to
`ok | degraded | unreachable | unknown`. 503 is an `ApiError` (degraded), not unreachable. The shell uses the session
base URL; Connect uses the debounced field value (only when the zod URL check passes). Health errors also feed the
connectivity flag through the cache handlers, which is what clears the banner when the API comes back. **M1:** show
"API ok" without a version (open question Q2).

### D7. Routing with a guarded layout and route `handle` metadata
`createBrowserRouter` with: `/connect` (public, redirects to `/events` if connected) and a pathless
`RequireSession` → `AppShell` layout. `RequireSession` redirects to `/connect` with `state.from`. Each route has
`handle: { section, crumb }` so `useMatches()` drives both the active nav item and breadcrumbs. Pages are `lazy`
route modules; unbuilt screens share a `ScreenPlaceholder` (title + id via `IdChip`). Catch-all renders a
`PageNotFound` inside the shell. The existing `/_foundations` route moves inside the shell, still behind
`import.meta.env.DEV`.

### D8. Shell built on shadcn `sidebar`
Use the shadcn `sidebar` (`collapsible="icon"`, built-in Ctrl/Cmd+B shortcut, tooltips when collapsed, persisted
state), `breadcrumb`, `dropdown-menu`; map `--sidebar-*` variables to existing surface/border tokens in
`src/styles/globals.css` (no hex). Width set to the prototype's 196 px via the `--sidebar-width` style. The design
sidebar is not collapsible, the brief says collapsible → behaviour follows the brief; collapsed rail is the only
deviation. Nav icons from lucide (List, ArrowLeftRight, LayoutDashboard, FolderKanban; Palette for Foundations)
instead of the prototype's glyphs.

### D9. Live context
`LiveProvider` (in the shell) exposes `{ live, setLive, refetchInterval, reportUpdated(ts), lastUpdatedAt }`.
`refetchInterval` is a constant 4000 ms when live (inside the 3–5 s rule) else `false`; lists pass it to their
queries and call `reportUpdated(dataUpdatedAt)`. The top bar shows "updated Ns ago" using the existing `useNow`
hook. Live defaults to on (prototype state) and is not persisted (Q4). Background tabs stop polling through TanStack's
default `refetchIntervalInBackground: false`.

### D10. Connectivity store and banner
A tiny external store (`src/api/connectivity.ts`) with `unreachable: boolean`, read by `useConnectivity()`; the shell
renders P1's `Banner variant="warning"` at the top of the content when true. Copy follows M9: "API unreachable —
it may be down, blocked by CORS, or failing with a server error."

### D11. Toasts
Add shadcn `sonner` component (installs `sonner`), mount `<Toaster />` in `App.tsx`, theme via tokens.
`toastApiError(err)` in `src/api/toast.ts` renders `detail` (or the network message) and, when present, the request
id in monospace with P1's `CopyButton`.

### D12. Name resolution
`useResourceIndex()` uses one query per list (`queryKeys.projects.list({all:true})`, then `useQueries` over projects
for endpoints and destinations, each following `next_cursor` with `limit=200`), `staleTime: 5 min`, combined into
`Map<id, { name, projectId, status }>`. `useEndpointName` / `useDestinationName` return
`{ label, resolved }`, falling back to `shortId` from `src/lib/format.ts`. The index is only fetched by components
that need names (no prefetch at login). Status is kept so P5 can derive Paused without another request.

### D13. Tests without new dependencies
A `stubFetch(routes)` helper in `src/test/` built on `vi.stubGlobal("fetch", …)` returns `Response` objects (JSON,
problem+json, `X-Request-ID`, or rejects with `TypeError` for network failure). MSW would be nicer but is not
approved. Fake timers for health/Live cadence.

## Risks / Trade-offs

- [Name index makes 1 + 2·N requests for N projects] → acceptable for a self-hosted tool with few projects; long
  stale time; revisit (per-id `GET /endpoints/{id}` fallback) if it becomes slow (Q3).
- [Key in `localStorage` is readable by any script on the origin] → accepted by decision 5; no third-party scripts,
  key never logged or put in URLs; Remember is opt-in.
- [500 without CORS headers looks like a network error] → banner and Connect copy mention server errors (M9).
- [Module-level stores leak between tests] → export reset helpers; reset in `src/test/setup.ts`.
- [shadcn `sidebar` brings extra files (sheet, separator, use-mobile hook) for a desktop-only app] → accepted; they
  are CLI-managed primitives and the mobile branch is simply unused.
- [Health on Connect fires on every edited URL] → 500 ms debounce and only for syntactically valid URLs.

## Migration Plan

Internal only. Remove `src/features/placeholder` and its test; the smoke test moves to the router/Connect. No data
migration. Rollback is a revert of the change.

## Resolved Questions (2026-12-11)

All resolved with the planned defaults:

- **Q1. `openapi-fetch`:** not adopted. Use the in-house wrapper typed with the generated schema (D1).
- **Q2. M1 version text:** the top bar shows "API ok" only, with no version.
- **Q3. Name index scale:** loading every project's endpoint and destination lists (1 + 2N requests) is accepted for
  a self-hosted tool with few projects. Revisit if project counts grow.
- **Q4. Live default:** on by default, not persisted across reloads.
- **Q5. Last base URL:** kept in `localStorage` after Disconnect to prefill Connect, even when Remember was unchecked.
  The key is never kept.
- **Q6. Sidebar:** collapsible to an icon rail, per the brief (the brief wins for behaviour).
