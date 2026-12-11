## 1. Dependencies and primitives

- [x] 1.1 Add shadcn primitives via the CLI: `input`, `label`, `checkbox`, `dropdown-menu`, `breadcrumb`, `sonner` (installs `sonner`), `sidebar` (pulls `sheet`, `separator`, hooks); do not hand-edit beyond token fixes
- [x] 1.2 Install `react-hook-form`, `zod`, `@hookform/resolvers` (pre-approved); confirm no other new dependency was pulled in besides shadcn's own
- [x] 1.3 Map `--sidebar-*` variables to existing surface/border/text/accent tokens in `src/styles/globals.css`; `no-hex` test still passes

## 2. Errors and problem parsing

- [x] 2.1 `src/api/errors.ts`: `ApiError` (status, title, detail, instance, requestId, fieldErrors), `NetworkError`, `isApiError`, `isNetworkError`, `isAbortError`
- [x] 2.2 `src/api/problem.ts`: `parseProblem(response, bodyText)` using generated `ProblemDetail` / `ValidationProblemDetail` / `FieldError` types, with fallback for non-JSON / non-problem bodies
- [x] 2.3 `problem.ts`: `toFormErrors(err, knownFields, rename?)` → `{ fields, unmatched }` (body path joined with `.`, query/path by param name) and a `applyToForm(setError, …)` helper for react-hook-form
- [x] 2.4 Tests: ProblemDetail, ValidationProblemDetail (nested loc), text/plain 400, empty body, `loc` → field mapping (matched, renamed, unmatched path/query)

## 3. API client

- [x] 3.1 `src/features/session/session-store.ts`: external store (`getSession`, `saveSession({baseUrl, apiKey}, remember)`, `clearSession(reason)`, `subscribe`, `useSession`, last base URL, test reset); base URL normalisation
- [x] 3.2 Tests: remember → localStorage only, not remember → sessionStorage only, restore order on load, clear removes both and keeps last base URL, reason recorded
- [x] 3.3 `src/api/client.ts`: `request<T>()` with path assertion, base URL from session or explicit credentials, Bearer only on `/api/v1/`, Accept/Content-Type, query serialisation (omit null/undefined, arrays repeat), `X-Request-ID` capture, 204 → undefined, `parseAs: "blob"`, NetworkError vs ApiError vs abort
- [x] 3.4 `src/test/fetch.ts`: `stubFetch` helper (JSON, problem+json, headers, network failure, call log); `src/test/session.ts` seed/clear helpers; reset stores in `src/test/setup.ts`
- [x] 3.5 Tests: URL composition and trailing-slash throw, Authorization present on `/api/v1` and absent on `/health`, explicit credentials override, `+` encoded as `%2B`, request id on ApiError, TypeError → NetworkError, abort passthrough, 500 → ApiError, 204, blob

## 4. Query layer and global handling

- [x] 4.1 `src/api/query-keys.ts`: hierarchical keys for health, projects (+ endpoints/destinations per project), endpoints, destinations, events, deliveries, stats; test prefix shape
- [x] 4.2 `src/api/connectivity.ts`: unreachable flag store + `useConnectivity`
- [x] 4.3 `src/api/toast.ts`: `toastApiError(err)` with detail / network message and request id + `CopyButton`
- [x] 4.4 Replace `src/api/query-client.ts` with `createQueryClient()`: retry policy, `QueryCache`/`MutationCache` onError (401 → `clearSession("rejected")` + `queryClient.clear()` unless `meta.skipAuthRedirect`; NetworkError → unreachable; mutation toasts unless `meta.errorToast === false`), onSuccess → reachable; typed `meta` via `Register`
- [x] 4.5 Update `src/test/render.tsx` to use `createQueryClient()` with zero retry delay
- [x] 4.6 Tests: no retry on 404, two retries on 503/NetworkError, mutation never retried, 401 clears session and cache, `skipAuthRedirect` respected, network error sets/clears flag, mutation error toasts with request id, opt-out suppresses toast, 401 does not toast

## 5. Health

- [x] 5.1 `src/api/hooks/use-health.ts`: `useHealth(baseUrl)` (20 s interval, no retry, no auth) → `ok | degraded | unreachable | unknown`
- [x] 5.2 Tests (fake timers): 200 → ok, 503 → degraded, network → unreachable, poll cadence

## 6. Routing and guard

- [x] 6.1 `src/routes/RequireSession.tsx` (redirect to `/connect` with `state.from`) and `/connect` redirect-when-connected wrapper
- [x] 6.2 `src/routes/router.tsx`: route table per spec with `handle: { section, crumb }`, lazy route modules, `/` → `/events`, `/_foundations` dev-only inside the shell, catch-all
- [x] 6.3 `src/features/placeholder/ScreenPlaceholder.tsx` (title + `IdChip` for detail routes) and `PageNotFound`; delete the P0 `PlaceholderPage` and its test
- [x] 6.4 Tests: deep link without session → Connect → back to deep link, connected `/connect` → `/events`, `/` → `/events`, unknown path → 404 view, 401 during a query lands on Connect with "Session key rejected"

## 7. Connect screen

- [x] 7.1 `src/features/connect/ConnectPage.tsx` layout per prototype (mark, title, description) with shadcn Input/Label/Checkbox/Button, zod schema, prefill (last base URL → env → default)
- [x] 7.2 Key reveal toggle (`aria-pressed`, Show/Hide label)
- [x] 7.3 Live health line for the debounced field URL using `useHealth`
- [x] 7.4 Validation mutation (`GET /api/v1/projects?limit=1`, explicit credentials, `skipAuthRedirect`, no toast), pending state, save per Remember, navigate to `from` or `/events`
- [x] 7.5 Error banners: 401 (focus key field), network/CORS with origin and `CORS_ORIGINS`, other status with detail + request id; `rejected` reason banner on arrival; clear on edit
- [x] 7.6 Tests: prefill, reveal, invalid URL blocks request, success saves to the right storage and navigates, 401 message, network message, other error with request id, single request on double submit, arrival after rejection

## 8. App shell

- [x] 8.1 `src/components/shell/AppShell.tsx`: `SidebarProvider` + sidebar + top bar + content outlet, `LiveProvider`, unreachable banner slot
- [x] 8.2 `AppSidebar.tsx`: mark + "Observatory", nav (Events, Deliveries, Dashboard, Projects) with active section from route handles, dev-only Foundations link, collapse toggle
- [x] 8.3 `TopBar.tsx` + `Breadcrumbs.tsx` from route handles (short id in mono for detail routes)
- [x] 8.4 `HealthIndicator.tsx` (status dot + text, host tooltip, tone from status tokens)
- [x] 8.5 `src/features/live/live-context.tsx` (`LiveProvider`, `useLive`) and `LiveToggle.tsx` ("updated Ns ago" via `useNow`, "paused", reduced-motion pulse)
- [x] 8.6 `SettingsMenu.tsx`: base URL + Disconnect (`clearSession("disconnected")`)
- [x] 8.7 Unreachable `Banner` wired to `useConnectivity`
- [x] 8.8 Mount `Toaster` in `src/App.tsx` and switch it to the new router/query client
- [x] 8.9 Tests: nav order and active item on detail routes, collapse keeps accessible names, breadcrumbs, health indicator states, Live toggle aria-pressed + refetch interval + "updated Ns ago", Disconnect lands on Connect without rejection banner, banner appears and clears

## 9. Name resolution

- [x] 9.1 `src/api/hooks/use-resource-index.ts`: projects (all pages, limit 200) → endpoints and destinations per project (all pages), 5 min stale time, combined map
- [x] 9.2 `useEndpointName` / `useDestinationName` returning `{ label, resolved }` with `shortId` fallback
- [x] 9.3 Tests: cursor following, known id, unknown id fallback, loading/error fallback, shared cache (one request per list)

## 10. Wrap-up

- [x] 10.1 Update the app-bootstrap smoke test (root without session shows Connect heading)
- [x] 10.2 Manual check against the running backend: healthy/unhealthy Connect, wrong key, CORS missing, connect, Live toggle, Disconnect, sidebar collapse, keyboard-only pass
- [x] 10.3 `npm run typecheck`, `npm run lint`, `npm run test` pass; tick P2 items in `docs/ROADMAP.md`
