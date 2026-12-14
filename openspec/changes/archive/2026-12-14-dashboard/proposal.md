## Why

The operator has no quick health read: `/dashboard` is still a placeholder, so volume, success rate and failures can only
be guessed from the lists. The Dashboard (roadmap phase P7) answers "is anything wrong right now?" and leads to the
deliveries that need fixing, which P5 and P6 already handle.

## What Changes

- **Dashboard screen** at `/dashboard` replaces the placeholder, with three blocks that load and fail independently.
- **Controls**, stored in the URL: window (1h / 24h / 7d, default 24h), bucket (hour / day, default hour), and one
  endpoint **or** one destination. The API accepts both ids at once; the UI never sends both.
- **KPI row** from `GET /stats/overview`: events received, success rate, dead letters, open deliveries, retries, latency.
  Values the API reports as `null` show "—".
- **Chart** from `GET /stats/timeseries`: deliveries per bucket stacked by status, events received as a line, partial
  buckets faded, a table view with the same numbers, and a note on how deliveries are counted.
- **Needs attention:** the latest dead letters, each opening the delivery side sheet over the dashboard. `GET /deliveries`
  has no endpoint filter, so with an endpoint selected the panel says so and links to that endpoint's failed events.
- **Live:** the statistics refresh every 15 s and the dead letters at the shared list interval, only while Live is on.
- **Unknown filter id:** the statistics API answers zeros for it, so the screen checks the id and says it does not exist.

Non-goals:
- a project filter, custom date ranges and buckets under an hour (not in the API or not in the brief)
- clicking a bar to open a filtered list, comparing periods, exporting
- attempts, latency or success rate over time (the API has no such series)
- counts in the sidebar (M2), and refreshing the statistics at once after a cancel or replay
- any new npm dependency (`recharts` is already installed)

## Capabilities

### New Capabilities
- `dashboard-controls`: the window, bucket and endpoint/destination filter, their URL state, the bucket limit guard, and
  an id that does not exist.
- `dashboard-stats`: the statistics requests (moving window, cache keys, polling, previous data) and the KPI row.
- `dashboard-chart`: the chart: data transform, series, partial buckets, axis, tooltip, table view, states.
- `dashboard-attention`: the latest dead letters, their behaviour per filter, opening a delivery, states.

### Modified Capabilities
- `app-shell`: views of aggregated data may poll at their own rate, like detail views, and follow the Live toggle.
- `delivery-sheet`: the Dashboard becomes a host page, with its own focus fallback.
- `ui-atoms`: `SegmentedControl` options can be disabled, with a reason.
- `design-tokens`: Geist Mono is also loaded in weight 600, which the KPI values use.
- `value-formatting`: counts, percentages and UTC bucket labels.

## Impact

- New:
  - `src/features/dashboard/`: page, controls, KPI row, chart, table, attention panel, pure helpers, and tests
  - `src/api/hooks/use-stats.ts` and `src/api/hooks/use-latest-dead-letters.ts`
- Changed:
  - `src/api/hooks/use-dead-letter-count.ts` (shares the overview query, same behaviour) and `src/api/query-keys.ts`
  - `src/components/common/SegmentedControl.tsx`, `src/lib/format.ts`, `src/main.tsx` (font weight)
  - `src/routes/router.tsx` and `src/features/placeholder/screens.tsx`
  - `src/test/fixtures.ts` and `docs/ROADMAP.md`
- API calls (no backend changes): `GET /api/v1/stats/overview`, `GET /api/v1/stats/timeseries`,
  `GET /api/v1/deliveries`, and `GET /api/v1/endpoints/{id}` or `GET /api/v1/destinations/{id}` for an unresolved id.
- Bundle: Recharts adds about 144 kB gzipped, only to the Dashboard's lazy route.
- Dependencies: none new.
