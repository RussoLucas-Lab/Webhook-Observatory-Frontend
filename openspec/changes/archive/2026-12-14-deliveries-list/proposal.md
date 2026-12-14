## Why

The operator can inspect one delivery (P5) but has no way to find the ones that need attention: `/deliveries` is still a
placeholder, so dead letters can only be reached by opening events one by one. The Deliveries list is the "queue to
fix" of the debug-and-recover flow (roadmap phase P6), and P7 and P10 link to it with a status or destination filter.

## What Changes

- **Deliveries screen** at `/deliveries` replaces the placeholder: a dense table, newest first, with status (including
  the derived **paused**), destination and replay tag, event, tries `n / max`, last error, next attempt or completion
  time, created, and row actions.
- **Status tabs:** All, Pending, Processing, Retry scheduled, Succeeded, Dead letter, Cancelled, stored as `?status=`.
  Only Dead letter has a count, from `GET /stats/overview` over the last 7 days and labelled "7d" (decision 2).
- **Filters:** destination and event id, stored in the URL as `destination_id` and `event_id`, shown as removable chips.
- **Pagination and Live:** "Load more" with cursors and no totals. While Live is on, only the first page is polled and
  merged by id.
- **Rows that change status:** unlike the Events list, a row leaves its status tab as soon as the app knows its status
  changed. A stale "Retry scheduled" row would otherwise stay in the queue with a Cancel button that can only fail.
- **Row actions:**
  - open: the existing side sheet (`?delivery=<id>`)
  - Cancel: only for `pending` and `retry_scheduled`, with the existing confirmation
  - Replay: the existing replay dialog, for every status
- **Fix carried over from P5 (its Q2):** a paused `retry_scheduled` delivery no longer shows a countdown. This also
  changes the event detail's Deliveries panel.

Non-goals:
- filters the API lacks (project, endpoint, date, `is_replay`, paused), sorting, and totals per tab
- the count badge on the sidebar's Deliveries item (M2)
- bulk cancel or replay, and "retry now"
- the deliveries table of the destination screen (P10) and the dashboard's "Needs attention" (P7); both can reuse
  pieces of this change
- any new npm dependency

## Capabilities

### New Capabilities
- `deliveries-list`: the Deliveries screen: query and pagination, columns, opening a row, Live polling, merging, rows
  leaving a tab, highlight, gap notice, and loading, empty and error states.
- `deliveries-filters`: the filter model in the URL, the status tabs, the dead-letter count, and the destination and
  event id filters.
- `delivery-row-actions`: Cancel and Replay from a row: availability, independence from the row, refresh and focus.

### Modified Capabilities
- `status-system`: `hasCountdown` is false for every paused delivery, `retry_scheduled` included.
- `delivery-sheet`: the Deliveries list becomes a host page, and focus has a fallback when the opener is gone.
- `delivery-cancel`: a 404, a 409 or a network error also refreshes the delivery lists.
- `name-resolution`: the filter option lists include destinations.

## Impact

- New:
  - `src/features/deliveries/`: page, table, tabs, filter bar, row action dialogs, filter model, live merge, and tests
  - `src/api/hooks/use-deliveries.ts` and `src/api/hooks/use-dead-letter-count.ts`
- Moved, without behaviour changes:
  - the delivery timing helper and cell, from `src/features/events/detail/` to `src/features/deliveries/`
  - the generic live-list helpers and the highlight hook, from `src/features/events/` to `src/features/live/`
- Changed:
  - `src/lib/status.ts`, `src/api/query-keys.ts`, `src/api/hooks/use-resource-index.ts`,
    `src/api/hooks/use-delivery-detail.ts`
  - `src/routes/router.tsx` and `src/features/placeholder/screens.tsx`
  - `src/test/fixtures.ts` and `docs/ROADMAP.md`
- API calls (no backend changes):
  - `GET /api/v1/deliveries`
  - `GET /api/v1/stats/overview`
  - the calls the sheet, the cancel dialog and the replay dialog already make
- Dependencies: none new.
