## Context

P2 delivered the typed client (`request`, `ApiError`, `NetworkError`), the query-keys factory, the global 401 /
unreachable handling, the Live context (`useLive()` → `refetchInterval` 4 s or `false`, `reportUpdated`), and the
cached name index (`useResourceIndex`, `useEndpointName`). P1 delivered `StatusBadge` (kind `event`), `DeliveryRatio`,
`RecoveredMarker`, `Timestamp`, `EmptyState`, `ErrorState`, `SkeletonTable`, `formatBytes`, `shortId`. `/events`
currently renders `EventsScreen` from `src/features/placeholder/screens.tsx`.

`GET /api/v1/events` (openapi `Page_EventSummary_`, items `EventSummary`) accepts `project_id`, `endpoint_id`,
`external_event_id` (1–255, exact), `delivery_status` (`OverallDeliveryStatus`, one value), `from` / `to` (date-time
with offset; `from` inclusive, `to` exclusive), `limit` (1–200, default 50), `cursor`. Results are newest first, ties
by id, forward-only, no totals. `delivery_status` is evaluated per request, so rows can enter or leave between pages
and polls. Shared components `FilterBar`, `FilterChip`, `LoadMore` do not exist yet; shadcn `popover`, `select` and
`table` are not installed yet (only `radix-ui`, already a dependency, is needed).

## Goals / Non-Goals

**Goals:**
- A dense, keyboard-reachable Events table matching the prototype (7 columns, chips row, Load more, live highlight).
- Filters that are shareable and survive reload (URL is the single source of truth).
- Live updates that never lose loaded pages or duplicate rows, and that cost one request per tick.
- Pure, unit-tested logic: filter ↔ URL, filters → API query, merge by id, new-id detection, gap detection.

**Non-Goals:**
- Event detail, replay, delivery sheet (P4/P5); the `/events/:id` route keeps its placeholder.
- Filters the API lacks (method, content type, text — G10), totals (G11), SSE (G12), virtualisation, sorting.

## Decisions

**D1. Module layout.**
`src/features/events/` holds `EventsPage.tsx` (route component), `EventsTable.tsx`, `EventsFilterBar.tsx` (wires
editors + chips to the URL), `filter-editors/*.tsx`, `filters.ts` (pure parse / serialise / toApiQuery / chip labels),
`live-merge.ts` (pure merge / new ids / gap), `use-events-filters.ts` (URL hook). Data hooks go in
`src/api/hooks/use-events.ts`. Generic atoms (`FilterChip`, `FilterBar`, `LoadMore`) go in `src/components/common`
and stay presentational, so P6 and the project/endpoint "Events" tabs reuse them. The router's `events` route lazy
loads `EventsPage` instead of the placeholder.

**D2. URL keys mirror the API names** (`project_id`, `endpoint_id`, `external_event_id`, `delivery_status`, `from`,
`to`) plus `range` for relative presets. Mirroring avoids a translation table and makes copied URLs self-explanatory;
`range` exists because a shared "last 24h" link must mean "last 24h when opened", not a frozen instant. Parsing is
strict and drops bad values (no 422 from a hand-edited URL); offsets are normalised to `Z` via `Date#toISOString`.
Editing filters pushes a history entry (Back undoes a filter); dropping invalid params on load uses `replace`.
*Alternative:* short keys (`project`, `status`) — rejected, P4/P8 deep links would need the mapping too.

**D3. Relative range resolved once per filter set.** `toApiQuery(filters, now)` turns `range` into `from`. The page
memoises the resolved query on the serialised filters (plus a "reset epoch" bumped by "Show latest" / Retry), so the
query key, every "Load more" cursor and every poll use the same `from`. *Alternative:* resolve on every fetch —
rejected: the key would change each render and cursors would mix windows.

**D4. Two queries: infinite list + polled head.**
- `useEventsInfinite(apiQuery)`: `useInfiniteQuery`, key `queryKeys.events.list(apiQuery)`, `initialPageParam: null`,
  `getNextPageParam: p => p.next_cursor ?? undefined`, `refetchInterval: false`, `refetchOnWindowFocus: false`,
  `staleTime: Infinity` (it is refreshed through the head merge or an explicit reset).
- `useEventsHead(apiQuery)`: `useQuery`, key `queryKeys.events.head(apiQuery)` (new key under `["events","list",
  "head", params]` so `events.lists()` invalidation still covers it), `limit=50`, no cursor,
  `refetchInterval: live.refetchInterval`, `refetchIntervalInBackground: false`, `enabled` only after the first
  infinite page succeeded, `initialData` = that first page with its `dataUpdatedAt` (no duplicate request at load).
TanStack v5 refetches *all* pages of an infinite query on refetch, which would violate "poll the first page only" and
cost N requests per tick; a separate head query costs one. *Alternative:* `from=<newest received_at>` polling (EXPLORE
§8) — rejected as the only mechanism because it never refreshes rollups of already-loaded rows.

**D5. Merge in the view, not in the cache.** `mergeEvents(headItems, pageItems)` builds a `Map` by id (head wins),
then sorts by `received_at` desc, `id` desc. The infinite cache stays exactly what the server returned (so cursors
remain valid). Rows that left a `delivery_status` filter are kept with last known data (see Q2). Sorting rather than
"head first" keeps order correct when a loaded row is absent from the head.

**D6. New-row highlight.** `newIds(prevIds, mergedIds)` returns ids not seen before; the page keeps the previous id set
in a ref, seeds it on the initial load and after "Load more" (so neither highlights), and clears it when the API
query changes. Highlighted ids are held in state and removed after 2.5 s. Styling uses a new token
`--wo-row-new` (`color-mix` of `--wo-accent`, about 7 %) plus an inset 2 px accent bar, with a `wo-row-new` keyframe
fading the tint; `motion-reduce` disables the animation (static highlight, removed on timeout). The prototype's first
row (`#6e8bff12` + `inset 2px 0 #6e8bff`) is the visual reference.

**D7. Gap detection.** `hasGap(head, loaded, limit)` is true when `head.items.length === limit`, no head id is in the
loaded set, and the oldest head `received_at` is newer than the newest loaded row. Then the head is not merged and an
info `Banner` above the table offers "Show latest", which bumps the reset epoch (D3) and resets the infinite query.

**D8. Table markup.** shadcn `table` (via CLI) styled to the prototype grid: 11 px uppercase muted headers, 8 px row
padding, hover row surface, mono for technical columns, size right aligned. Each row's "received" cell contains a
`<Link to="/events/:id">` stretched over the row (pseudo-element overlay) for click, middle-click and keyboard;
the row itself has no `onClick`, so there is a single focus stop per row and native link semantics.

**D9. Filter editors.** "+ Filter" is a `DropdownMenu` (installed) listing the five filters; choosing one opens a
`Popover` (shadcn CLI) anchored to the trigger with the editor form. Project / endpoint / status use shadcn `Select`
(CLI); options come from new `useProjectOptions()` / `useEndpointOptions(projectId?)` on top of the existing index
(no new requests), and a `useProjectName(id)` mirrors the endpoint/destination lookups. The time-range editor offers
three presets and a custom pair of native `datetime-local` inputs interpreted as UTC (labelled "UTC"), validated
`from < to` (see Q1). External id is an `Input`, trimmed, max 255. Editors use plain controlled state (no
react-hook-form needed for single fields). Clicking an existing chip re-opens its editor (nice-to-have, see tasks).

**D10. Failed preset** is a `Toggle` (installed) in the `FilterBar` leading slot next to "+ Filter", bound to
`delivery_status === "failed"`; it only touches `delivery_status`.

**D11. States.** First load: `SkeletonTable` (7 columns, ~8 rows). Empty: `EmptyState` with the two copies; "Clear
filters" removes all filter keys. First-page error: `ErrorState` with `ApiError.detail`, `requestId`, Retry
(`refetch`); network errors also trigger the existing global banner. Load-more error: `LoadMore` inline error.
Head-poll errors: ignored in the view (global handling covers 401 / unreachable), rows stay. The page calls
`reportUpdated(max(infinite.dataUpdatedAt, head.dataUpdatedAt))`.

**D12. Endpoint names** are resolved once per render via `useResourceIndex()` and a `resolve(id)` closure passed to
rows, instead of a `useEndpointName` hook per row (same cache, fewer subscriptions).

## Risks / Trade-offs

- [Rows that left a `delivery_status` filter stay with stale data] → documented, refreshed on filter change or "Show
  latest"; Q2 offers the alternative.
- [Tie order: the API orders ties "by id" without stating direction] → client sorts `id` desc to match newest-first;
  microsecond ties are rare and a mismatch only swaps two adjacent rows.
- [Head and first page may briefly disagree after a reset] → head `initialData` is reseeded from the new first page
  when the key changes, so they start identical.
- [A rare `delivery_status` value on a large table is slow server-side (EXPLORE §5.13)] → polling interval is 4 s and
  `refetchIntervalInBackground: false`; TanStack does not overlap polls of the same key.
- [Native `datetime-local` styling varies by browser] → acceptable for a dev tool; dark `color-scheme` set on inputs.
- [Name index still loading] → chips and rows show short ids, then update when names arrive (spec'd fallback).

## Migration Plan

Frontend only. The `events` route switches from the placeholder to `EventsPage`; `EventsScreen` is removed from
`screens.tsx`. The app-shell test expecting the Events placeholder is updated. Rollback = revert the change.

## Open Questions

- **Q1 (RESOLVED: recommended default accepted). Custom date range input.** A calendar picker would need `react-day-picker` (shadcn `calendar`), which is not
  approved. *Recommended default:* presets (1h / 24h / 7d) plus native `datetime-local` inputs interpreted as UTC,
  no new dependency.
- **Q2 (RESOLVED: recommended default accepted). Rows that leave a `delivery_status` filter during Live.** Keep them with last known data, or drop rows that
  fall inside the polled window but are missing from it. *Recommended default:* keep (never remove loaded rows; no
  surprising disappearances while reading); they go away on filter change or "Show latest".
- **Q3 (RESOLVED: recommended default accepted). Gap handling** (more than 50 new events between polls). *Recommended default:* do not merge; show a "Show
  latest" notice that resets the list (no silent holes). Alternative: auto-reset, which would discard loaded pages.
- **Q4 (RESOLVED: recommended default accepted). Filter history.** *Recommended default:* push a history entry per filter edit (Back undoes it); `replace`
  when cleaning invalid params on load.
- **Q5 (RESOLVED: recommended default accepted). Failed preset semantics.** *Recommended default:* toggle that only sets/removes `delivery_status=failed` and
  keeps other filters (brief: "quick Failed preset"; the prototype shows only the resulting `status: failed` chip).
- **Q6 (RESOLVED: recommended default accepted). Project context per row.** The prototype has no project column (M5). *Recommended default:* no project
  column; the endpoint name tooltip shows the project name when resolved.

### Source notes (no blocking mismatch)

- The prototype shows "+ Filter" and chips but no Failed button; the brief asks for the preset → brief wins for
  behaviour (D10).
- The prototype's "range: last 24h" chip has no API counterpart; it is resolved client-side to `from` (D2/D3).
- The chip label "status" maps to the API param `delivery_status`; mock ids with prefixes are shown as 8-char UUIDs
  (M4); the ratio "1/3" matches `DeliveryRatio` (succeeded / total).
- EXPLORE §8 suggests `from=<newest>` for live lists; not used as the sole mechanism (D4).
