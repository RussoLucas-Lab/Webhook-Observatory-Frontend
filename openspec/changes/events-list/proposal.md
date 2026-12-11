## Why

Debugging starts with "what came in and did it get delivered?", and P2 left `/events` as a placeholder. The Events
list is the landing screen and the entry point to every recovery flow (event detail, replay, delivery sheet), so it is
the first data view to build (roadmap phase P3). It also establishes the list patterns later phases reuse: URL-backed
filters with chips, cursor "Load more", and Live polling that merges by id.

## What Changes

- **Events screen** at `/events` replaces the placeholder: dense table with received (relative, UTC tooltip),
  delivery (event rollup `StatusBadge` + `DeliveryRatio` + `RecoveredMarker`), endpoint name (resolved, short-id
  fallback), external id, content type, body size, source IP. Row click / Enter opens `/events/:id`.
- **Data**: `useInfiniteQuery` on `GET /api/v1/events` (`limit=50`, `next_cursor`), "Load more" button, no totals
  ("Showing latest · no totals").
- **Filters in the URL** (`project_id`, `endpoint_id`, `range` preset or `from`/`to`, `external_event_id`,
  `delivery_status`): pure parse/serialise helpers that drop invalid values, `from`/`to` always sent as UTC ISO with
  `Z`. "+ Filter" menu with an editor per filter, removable chips with resolved names, "Clear all", and a one-click
  **Failed** preset.
- **Live mode**: while Live is on, the first page is polled every 4 s (shared Live context) and merged by id into the
  loaded rows; fresher rows replace older copies, new rows get a brief highlight, already-loaded pages are never
  dropped or refetched, and a gap (more than 50 new events between polls) offers "Show latest".
- **States**: skeleton loading, "No events yet" vs "No events match these filters" (+ Clear filters), error with
  request id + retry, inline error on a failed "Load more" that keeps loaded rows.
- **Reusable atoms**: `FilterChip`, `FilterBar` and `LoadMore` in `src/components/common` (P6 and project/endpoint
  tabs reuse them); a row-highlight token and reduced-motion-safe animation.
- **Name resolution**: expose project names and the project/endpoint option lists the filters need, from the existing
  cached index (no extra requests).
- shadcn primitives added via the CLI as needed (`popover`, `select`, `table`); no new npm dependencies.

Non-goals: event detail, replay and the delivery sheet (P4/P5); filters the API lacks (method, content type, text
search — G10); totals or page numbers (G11); SSE/websockets (G12); virtualisation of the list.

## Capabilities

### New Capabilities
- `events-list`: the `/events` screen — query and pagination, columns and row navigation, Live polling with
  merge-by-id and new-row highlight, loading / empty / error states.
- `events-filters`: events filter model and its URL search-param serialisation, filter editors, chips, "Clear all"
  and the Failed preset.

### Modified Capabilities
- `ui-atoms`: adds `FilterChip` / `FilterBar` and `LoadMore` presentational atoms.
- `name-resolution`: adds project name lookup and project / endpoint option lists derived from the cached index.
- `design-tokens`: adds a new-row highlight token and a highlight animation that respects reduced motion.
- `app-shell`: the shell layout scenario for `/events` now shows the Events screen instead of a placeholder.

## Impact

- New: `src/features/events/` (screen, table, filter bar wiring, live merge), `src/features/events/filters.ts`
  (+ tests), `src/api/hooks/use-events.ts`, `src/components/common/{FilterChip,FilterBar,LoadMore}.tsx`.
- Changed: `src/api/query-keys.ts` (events head key), `src/api/hooks/use-resource-index.ts` (projects + options),
  `src/routes/router.tsx` / `src/features/placeholder/screens.tsx` (Events no longer a placeholder),
  `src/styles/globals.css` (highlight token), `src/test/fixtures.ts` (§12 event list items).
- API: `GET /api/v1/events` only (plus the already-cached project/endpoint lists). No backend changes.
- Dependencies: none new; shadcn primitives via CLI only (they use the installed `radix-ui`).
