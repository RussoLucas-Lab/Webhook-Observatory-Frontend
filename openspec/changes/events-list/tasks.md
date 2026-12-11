## 1. Primitives, tokens and fixtures

- [x] 1.1 Add shadcn primitives via the CLI: `popover`, `select`, `table`; confirm no npm dependency besides the existing `radix-ui` was added; map any new variables to existing tokens
- [x] 1.2 `src/styles/globals.css`: `--wo-row-new` (color-mix of `--wo-accent`), Tailwind utility, `wo-row-new` fade keyframe (~2.5 s) disabled under `motion-reduce`; `no-hex` test still passes
- [x] 1.3 `src/test/fixtures.ts`: the three §12 event list items (`EventSummary`) and a `eventsPage(items, next_cursor)` helper; a few extra items for merge/gap tests

## 2. Shared atoms

- [x] 2.1 `src/components/common/FilterChip.tsx` and `FilterBar.tsx` (leading slot, chips, "Clear all" only with chips), presentational
- [x] 2.2 `src/components/common/LoadMore.tsx` (idle, loading with `aria-busy`, inline error + Retry, hidden when no more)
- [x] 2.3 Tests: chip remove callback and accessible name, Clear all visibility, LoadMore states
- [x] 2.4 Add the new atoms to the dev-only Foundations page

## 3. Filter model (pure)

- [x] 3.1 `src/features/events/filters.ts`: `EventsFilters` type, `parseFilters(URLSearchParams)` (UUID, enum, range, offset-required dates normalised to `Z`, trimmed external id 1–255; range wins over from/to), `serialiseFilters(filters, base?)` preserving unrelated params, `clearFilters`, `hasActiveFilters`
- [x] 3.2 `toApiQuery(filters, now)`: range → `from = now − duration`, explicit bounds as `Z` strings, omit empties
- [x] 3.3 `chipLabel` helpers: range text ("last 24h", `<from> → <to>` UTC, open end `…`), status value, external id
- [x] 3.4 Tests: round trip for every key, invalid values dropped, `+02:00` → `Z`, range over from/to, unrelated params kept, `toApiQuery` with a fixed clock, chip labels

## 4. Name resolution additions

- [x] 4.1 `use-resource-index.ts`: `useProjectName(id)`, `useProjectOptions()` (sorted by name), `useEndpointOptions(projectId?)` (sorted, includes revoked/disabled with status), all from the cached index
- [x] 4.2 Tests: known/unknown project, endpoint options restricted to a project, no extra requests

## 5. Data hooks and live merge (pure + hooks)

- [x] 5.1 `query-keys.ts`: `events.head(params)` under `["events","list","head",params]`; update the query-keys test
- [x] 5.2 `src/features/events/live-merge.ts`: `mergeEvents(head, pages)` (dedupe by id, head wins, sort `received_at` desc then `id` desc), `newIds(prev, merged)`, `hasGap(headItems, loadedItems, limit)`
- [x] 5.3 Tests: in-place status update, new event on top, duplicates across pages, row absent from head kept, tie order, new-id detection, gap true/false cases
- [x] 5.4 `src/api/hooks/use-events.ts`: `useEventsInfinite(apiQuery)` (limit 50, cursor, no interval/focus refetch, `staleTime: Infinity`) and `useEventsHead(apiQuery, { enabled, initialData })` (Live `refetchInterval`, no background polling)
- [x] 5.5 Tests with `stubFetch`: Load more sends `cursor` + same filters; head polls without cursor only while Live is on and never refetches later pages; no duplicate request at initial load

## 6. Events screen

- [x] 6.1 `src/features/events/use-events-filters.ts`: read filters from `useSearchParams`, `setFilters` (push), invalid-param cleanup (replace), memoised API query keyed on serialised filters + reset epoch (D3)
- [x] 6.2 `EventsTable.tsx`: shadcn table, 7 columns per spec, `Timestamp`, `StatusBadge` kind `event` + `DeliveryRatio` + `RecoveredMarker`, endpoint name via one `useResourceIndex()` resolver (project name in tooltip), `—` fallbacks, `formatBytes`, row link overlay to `/events/:id`, highlight class for new ids
- [x] 6.3 `EventsFilterBar.tsx` + editors: "+ Filter" dropdown → popover editors (project select, endpoint select scoped by project, time range presets + UTC `datetime-local` pair with `from < to` validation, external id input, delivery status select with badges); chips with resolved names; Clear all; Failed `Toggle`; project change drops a foreign endpoint
- [x] 6.4 `EventsPage.tsx`: header ("Events", "Showing latest · no totals"), filter bar, merge + highlight state (seeded on initial load and Load more, reset on filter change, cleared after 2.5 s), gap `Banner` with "Show latest", `LoadMore`, `reportUpdated` to the Live context
- [x] 6.5 States: `SkeletonTable` on first load, empty copy with/without filters + "Clear filters", `ErrorState` (detail incl. 422, request id, Retry), inline Load more error, poll errors keep rows
- [x] 6.6 Router: `events` route lazy loads `EventsPage`; remove `EventsScreen` placeholder; update the app-shell test scenario to expect the Events screen

## 7. Screen tests

- [x] 7.1 Rollup rendering: §12 items show Failed + `1/2` + "replayed OK", In progress rows, nullable fields as `—` / `0 B`, unknown `overall_status` fallback
- [x] 7.2 Filters ↔ URL in the page: applying external id updates URL and refetches from page 1; removing a chip; Clear all; Failed preset on/off with `aria-pressed`; unresolved endpoint chip shows short id
- [x] 7.3 Live: poll merges a new row on top with highlight; Live off sends no requests; loaded pages kept after poll; gap shows "Show latest" and resets
- [x] 7.4 States: empty without filters, empty with filters + Clear filters, initial 500 with request id + Retry, Load more failure keeps rows
- [x] 7.5 Keyboard: tab to a row link, Enter navigates to `/events/:id`

## 8. Verify

- [x] 8.1 `npm run typecheck`, `npm run lint`, `npm run test` pass; `npm run format:check` clean
- [ ] 8.2 Manual check against the running backend (seed events via Bruno/curl): filters, Load more, Live highlight, Failed preset, reduced motion
