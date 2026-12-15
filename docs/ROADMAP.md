# Frontend roadmap

How we get from an empty repo to a complete v1 of the Webhook Observatory UI.

- **Source docs:** `docs/EXPLORE_RESULT.md` (API contract), `docs/CLAUDE_DESIGN_PROMPT.md` (brief),
  `docs/DESIGN_HANDOFF.md` (tokens, components, design vs API mismatches).
- **Workflow:** each phase below is one or more OpenSpec changes (`/opsx:propose` → review → `/opsx:apply` →
  `/opsx:archive`). Suggested change names are given per phase. Keep increments to one screen or component group.
- **Definition of done (every phase):** `npm run typecheck`, `npm run lint` and `npm run test` pass; every new
  data view has loading, empty, error and 404 states; no hard-coded hex values; keyboard reachable.
- **Order** follows the brief's priority (debugging and recovery first, setup last). Setup screens come late,
  so seed test data meanwhile with the backend's Bruno collection (`../backend/bruno`) or `curl`.

```
P0 bootstrap ─▶ P1 foundations ─▶ P2 api + connect + shell ─┬─▶ P3 events list ─▶ P4 event detail ─┐
                                                            │                                     ├─▶ P6 deliveries list ─▶ P7 dashboard
                                                            │                    P5 delivery detail┘
                                                            └─▶ P8 projects ─▶ P9 endpoints ─▶ P10 destinations ─▶ P11 polish
```

P8–P10 depend only on P2, so they can move earlier if real setup flows are needed sooner.

---

## Prerequisites (outside this repo)

- [ ] Backend running locally (`../backend/compose.yaml`) with `CORS_ORIGINS=http://localhost:5173`.
- [ ] `ALLOW_PRIVATE_DESTINATIONS=true` locally, so the demo destination (httpbin) works.
- [x] Decisions in `docs/DESIGN_HANDOFF.md` section 6 answered (2026-12-10).

---

## P0 — Project bootstrap · `bootstrap-frontend` ✅ done (2026-12-10)

**Goal:** an empty app that builds, lints, tests and talks to typed API definitions.

- Vite + React + TypeScript (strict), path alias `@/`.
- Tailwind CSS + `shadcn init` (dark only, CSS variables); lucide-react.
- React Router, TanStack Query (+ devtools in dev), Recharts.
- Vitest + Testing Library + jsdom; ESLint (+ Prettier if you want it).
- Scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `gen:api` (`openapi-typescript` from `$OPENAPI_URL`
  → `openapi.json` + `src/api/schema.ts`).
- `.env.example` with `VITE_API_BASE_URL=http://localhost:8000`; `.gitignore` covers `.env*`.
- First `openapi.json` + `schema.ts` generated from the running backend; README notes the backend commit.
- Fill `openspec/config.yaml` `context:` with the stack and conventions from `CLAUDE.md`.

**Done when:** `npm run dev` shows a placeholder page and all checks pass locally and in CI.

CI (`.github/workflows/ci.yml`: typecheck, lint, format check, test, build on every push and PR) was added
right after P0, once the GitHub remote existed, instead of waiting for P11.

---

## P1 — Foundations and design system · `design-foundations` ✅ done (2026-12-11)

**Goal:** tokens and the reusable atoms every screen uses.

- Tokens in `src/styles` (surfaces, borders, text, accent, status set, banners, radii) mapped to shadcn variables.
  Geist + Geist Mono loaded per decision 4.
- `src/lib/status.ts`: one map for every status kind → token, icon, label; `isPaused(delivery, destination)`;
  `isRecovered(summary)`; `isTerminal(status)`; `canCancel(status)`; safe fallback for unknown values.
- `src/lib/format.ts`: bytes, durations (ms), relative time, absolute UTC, countdown, short id, HTTP status class.
- Components: `StatusBadge`, `IdChip`, `Timestamp`, `Countdown`, `HttpStatus`, `ErrorCodeChip`, `RedactedValue`,
  `ReplayTag`, `RecoveredMarker`, `DeliveryRatio`, `KeyValueTable`, `EmptyState`, `ErrorState`, `NotFoundState`,
  `Banner`, `SectionCard`, `MetaGrid`, `SegmentedControl`, skeleton helpers.
- shadcn primitives added via CLI as needed (Button, Badge, Tooltip, Tabs, Dialog, Sheet, Input, Select, Skeleton…).
- Optional dev-only `/_foundations` route that mirrors the prototype's Foundations page.

**Tests:** status mapping (all values + unknown), paused/recovered derivations, every formatter.

---

## P2 — API layer, Connect and app shell · `api-client-and-shell` ✅ done (2026-12-11)

**Goal:** authenticated, typed access to the API and the frame every screen lives in.

- `src/api/client.ts`: base URL + `Authorization: Bearer`, JSON, no trailing slashes, reads `X-Request-ID`,
  distinguishes network errors (no response) from HTTP errors.
- `src/api/problem.ts`: parse `ProblemDetail` / `ValidationProblemDetail`, typed `ApiError`
  (`status`, `detail`, `requestId`, `fieldErrors` from `errors[].loc`).
- Query keys factory; global QueryClient error handling: any 401 → clear key → `/connect` with
  "Session key rejected"; network error → global "API unreachable" banner.
- Auth/session store (decision 5); `/health` polling every 15–30 s.
- **Connect screen:** URL + key (reveal), live health, validate with `GET /projects?limit=1`, distinct 401 and
  network/CORS messages, Remember checkbox.
- **App shell:** collapsible sidebar (order per decision 1), top bar with breadcrumbs, health indicator,
  Live toggle ("updated Ns ago", shared context consumed by lists), disconnect menu.
- Error toasts with copyable Request ID (`sonner` if approved).
- Routes: `/connect`, `/events`, `/events/:id`, `/deliveries`, `/deliveries/:id`, `/dashboard`, `/projects`,
  `/projects/:id`, `/endpoints/:id`, `/destinations/:id`, 404.
- Name resolution helpers: cache project → endpoints/destinations lists to map ids to names (fallback short id).

**Tests:** client headers, problem parsing, `loc` → field mapping, 401 redirect, network-error detection, Connect flows.

---

## P3 — Events list · `events-list` ✅ done (2026-12-11)

- `useInfiniteQuery` on `GET /events` (cursor, `limit` 50), "Load more", no totals.
- Filters stored in URL search params: project, endpoint, date range (`from`/`to` with `Z`), external event id,
  `delivery_status`; removable chips, "Clear all", **Failed** preset.
- Columns: received, delivery (badge + ratio + recovered), endpoint name, external id, content type, size, source IP.
- Live mode: poll first page every 3–5 s, merge by id, highlight new rows; never drop already-loaded pages.
- Empty ("No events yet" vs "No events match these filters" + clear), loading, error states.

**Tests:** filter ↔ URL serialisation, merge-by-id logic, rollup rendering.

---

## P4 — Event detail and replay · `event-detail` ✅ done (2026-12-11)

- Header + meta grid; Replay primary action.
- Body tab: JSON pretty view with collapse + raw toggle, copy, **Download** via fetch + blob
  (`GET /events/{id}/body`); binary placeholder for `body_base64`; empty-body state; lazy render for up to 1 MiB.
- Headers and Query tabs with `KeyValueTable` and `[REDACTED]` styling.
- Deliveries panel (oldest first, replay tag, attempts n/max, last error, countdown or completion time); row opens
  the delivery sheet (P5).
- Replay dialog: project destinations, linked first, disabled unselectable; button disabled while in flight;
  success toast + refetch.
- Polling ~2 s while the rollup is non-terminal. Retention 404 state.

**Tests:** body viewer variants (json, text, binary, empty), replay dialog (in-flight lock, disabled destinations, 409/422 handling).

---

## P5 — Delivery detail · `delivery-detail` ✅ done (2026-12-14)

- Side sheet from any list + full page at `/deliveries/:id` (same component).
- Header: badge (with derived paused), destination, event link, attempts n/max, created/completed,
  `dead_letter_reason` in plain words, paused banner, retry countdown banner.
- Attempt timeline from `GET /deliveries/{id}/attempts`: outcome badge, HTTP status, duration, error message,
  times, collapsible response excerpt, animated `in_progress`, "worker lease expired" for `abandoned`.
- Cancel (only `pending`/`retry_scheduled`, confirm, 409 shows server detail) and Replay event.
- Poll ~2 s until terminal; footer text per decision 3.

**Tests:** cancel availability and 409, paused derivation in the header, polling stops on terminal states.

---

## P6 — Deliveries list · `deliveries-list` ✅ done (2026-12-14)

- Status tabs (All + 6 statuses) mapped to `?status=`; dead letter emphasised (count per decision 2).
- Filters: destination, event id. Columns as in the design; row actions Cancel / Replay event / open sheet.
- Live mode polling; infinite query; empty/error states per tab.

**Tests:** tab ↔ query param, row action visibility per status.

---

## P7 — Dashboard · `dashboard` ✅ done (2026-12-14)

- Controls: 1h / 24h / 7d, hour / day bucket, one endpoint **or** one destination filter.
- KPIs from `stats/overview` (null-safe "—", `sample_count` subtle).
- Stacked bar chart from `stats/timeseries` (Recharts, status tokens, partial first/last buckets dimmed,
  events received line), with the "counted by current status" note.
- "Needs attention": latest `GET /deliveries?status=dead_letter`, links to the delivery sheet.
- Guard the 744-bucket limit (e.g. 7d + hour = up to 169, fine; disable invalid combos).

**Tests:** KPI derivations (open deliveries, retries ratio, nulls), timeseries → chart data transform.

---

## P8 — Projects · `projects` ✅ done (2026-12-14)

- Projects list + "New project" dialog (name, description), field errors from 422.
- Project detail: inline edit (PATCH only changed fields), tabs Endpoints / Destinations / Events (pre-filtered).
- Endpoints and destinations tables as designed.
- First-run empty state guiding project → endpoint → destination → link.

---

## P9 — Endpoints · `endpoints` ✅ done (2026-12-14)

- Create form (name, optional signature secret, signature header default `X-Signature`, dedup header), opened by
  "New endpoint" at the right of the project's tabs (Endpoints tab).
- Replaces what P8 shows in the setup guide instead: the endpoint step's API request (by the same action) and the
  link step's (by a link to the endpoint's screen). Modify, then remove, the `project-resources` requirement
  "Creating endpoints and destinations through the API". Invalidate `projects.endpoints(id)` after creating.
- **One-time dialog**: ingest URL + token + curl example, copy buttons, strong warning, closes only on
  "I've copied it"; never stored or cached (remove from the query cache).
- Endpoint detail: enable/disable switch, masked ingest URL, signature card (set/replace/remove secret;
  `null` removes), dedup card, linked destinations (PUT/DELETE links, combobox of project destinations,
  "affects only future events"), recent events.
- Revoke: type-the-name confirmation, irreversible; revoked state read-only with banner; any 409 explained.

**Tests:** one-time dialog (can't dismiss, token not persisted), revoke confirmation, PATCH payload builder.

---

## P10 — Destinations · `destinations` ✅ done (2026-12-14)

- Create and edit form: name, URL, timeout (1000–30000), max attempts (1–10), auth header (name + write-only
  value, "•••• set", remove = `null`).
- "New destination" at the right of the project's tabs (Destinations tab) replaces the API request in the setup
  guide's destination step. Invalidate `projects.destinations(id)` after creating.
- Remove the `project-resources` requirement "Creating endpoints and destinations through the API", and reuse the
  shared form helpers (`src/api/submit-error.ts`, `FormErrors`, `RowLink`, `table-classes`).
- Send `url` only if changed; pending "Checking DNS…" state (~3 s); server URL errors inline via `loc`.
- Disable switch with "waiting deliveries will be paused" confirmation.
- Deliveries to this destination with status tabs; help text on what the destination receives.

**Tests:** PATCH diff builder (only changed fields, null semantics), field-error mapping.

---

## P11 — Polish and hardening · `ui-polish` ✅ done (2026-12-15)

- Audit every view for loading / empty / error / 404 states and reduced motion.
- Accessibility pass: focus rings, labels, contrast on dark surfaces, keyboard paths for sheet and dialogs.
- Performance: large bodies, long lists, polling only on visible tabs (`refetchIntervalInBackground: false`).
- README: setup, env, backend commit matched, screenshots.
- CI is already in place (see P0); extend it only if needed (e.g. a schema drift check).

---

## P12 — Read-only access · `read-only-access` ✅ done (2026-12-15)

A session with the read-only key sees everything and can change nothing: write controls are visible, disabled and explain why,
and the top bar says "Read-only". Needs a backend at `4afcf77` or later. `public-demo` builds on it.

## P13 — Public demo · `public-demo` (code done 2026-12-15, deployment pending)

One-click read-only demo, wake-up explanation, "Send demo webhook", narrow top bar, Cloudflare Pages hosting and
`docs/DEPLOYMENT.md`. Needs a backend at `f5cae6e` or later with `DEMO_MODE=true`.

## Later (needs backend work, not v1)

Tracked as gaps in `EXPLORE_RESULT.md` section 13: names embedded in deliveries/events (G7), reverse
destination → endpoints lookup (G8), counts (G11), SSE live updates (G12), exposed server config for retention
and backoff (G13, G21), retry-now / bulk actions (G14), token rotation (G15), test webhooks (G16), worker health (G17).
