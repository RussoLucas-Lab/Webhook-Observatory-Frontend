## 1. Groundwork

- [x] 1.1 `src/lib/format.ts`: `formatCount`, `formatPercent`, `formatUtcHour`, `formatUtcDay`, with tests (rounding at the
  extremes, nulls, a runtime time zone other than UTC)
- [x] 1.2 `SegmentedControl.tsx`: options can be `disabled`, with a reason as the native title and the group's accessible
  description. Tests: click and arrow keys skip it
- [x] 1.3 `src/main.tsx`: load `@fontsource/geist-mono/600.css` (D9)
- [x] 1.4 `src/api/query-keys.ts`: `deliveries.latest(params)` under `deliveries.lists()`, with a test
- [x] 1.5 `src/test/fixtures.ts`: the timeseries sample of EXPLORE §12, an empty overview (zeros and nulls), and a
  `timeseries({ from, to, bucket })` builder that aligns to UTC and fills zeros like the API

## 2. Pure logic

- [x] 2.1 `src/features/dashboard/filters.ts` (D2, D4): types, `parseFilters`, `serialiseFilters` (defaults left out,
  unrelated parameters kept), `maxBuckets`, `isBucketAllowed`, `toApiFilter`
- [x] 2.2 Tests: round trip, invalid values, both ids, 1h with day, `delivery` kept, and every offered combination at most
  744 buckets
- [x] 2.3 `src/features/dashboard/kpis.ts` (D9): the six tiles from a `StatsOverview`
- [x] 2.4 Tests: the sample, open deliveries, the retries ratio, no attempts, every nullable field as `null`
- [x] 2.5 `src/features/dashboard/chart-data.ts` (D10, D11): `toChartData`, `hasActivity`, `chartTicks`
- [x] 2.6 Tests: the sample, `other`, partial flags (unaligned, ending on a bound, one bucket, daily), ticks for 1h, 24h and
  7d by hour and 7d by day

## 3. Data hooks

- [x] 3.1 `src/api/hooks/use-stats.ts` (D5–D8): `statsOverviewOptions`, `useStatsOverview`, `useStatsTimeseries`, with
  `from` per request, 15 s interval and stale time, and previous data kept
- [x] 3.2 `useDeadLetterCount` uses `statsOverviewOptions`. Its existing tests pass unchanged
- [x] 3.3 `src/api/hooks/use-latest-dead-letters.ts` (D14): limit 5, destination filter, shared Live interval, disabled with
  an endpoint filter
- [x] 3.4 `src/features/dashboard/use-filter-target.ts` (D15): name from the index, lookup by id only when it has settled
  without it
- [x] 3.5 Tests with `stubFetch` and fake timers:
  - `from` has `Z` and moves with the clock, `to` is absent, and the cache keeps one entry per query
  - polling only while Live is on
  - the lookup is not sent for a known id, and 200, 404 and 500 give a name, "not found" and the short id

## 4. Controls

- [x] 4.1 `use-dashboard-filters.ts`: read from the URL, push on change, `replace` to clean invalid values
- [x] 4.2 `DashboardControls.tsx` (D3, D4): window, bucket with Day disabled at 1h, and the filter menu with its radio group
- [x] 4.3 Tests: deep link, Back, switching from an endpoint to a destination, "All", 7d by day to 1h, keyboard use of the
  menu, disabled and revoked options marked

## 5. Blocks

- [x] 5.1 `KpiRow.tsx`: tiles, full text for abbreviations, dead tone only above zero, skeleton, error
- [x] 5.2 `DeliveriesChart.tsx` (D10–D12): Recharts bars and line from tokens, gaps, faded partial buckets, ticks, custom
  tooltip with polite announcements, accessible name, no animation, optional fixed size for tests (D17)
- [x] 5.3 `BucketTable.tsx`: the same buckets as a table with column headers, in a scrollable area of limited height
- [x] 5.4 `DeliveriesChartCard.tsx`: title, legend, Chart / Table switch, note, skeleton, empty and error states
- [x] 5.5 `AttentionPanel.tsx` (D14): rows, window count, "View all", the endpoint filter message, skeleton, empty, error
- [x] 5.6 `DashboardPage.tsx`: the three blocks, the not-found state (D15), dimmed previous data with `aria-busy`,
  `reportUpdated` with the older statistics update, and `DeliverySheet` with "View all" as the focus fallback
- [x] 5.7 Router: lazy load `DashboardPage` on `dashboard` and remove `DashboardScreen`

## 6. Screen tests

- [x] 6.1 Chart at a fixed size: bars for the sample, faded partial buckets, and the arrow keys move the tooltip
- [x] 6.2 Page with the samples: the six KPIs, the legend and note, and the table view with the response's numbers
- [x] 6.3 Independent failures: each of the three requests failing alone with its request id and Retry, and a failed poll
  that keeps the data
- [x] 6.4 Empty window: "—" for the null values, "No activity in this window", "No dead letters"
- [x] 6.5 Changing the window keeps the old numbers with `aria-busy`, and a failure after the change shows the error
- [x] 6.6 Needs attention: destination filter in the request and in "View all"; with an endpoint, no request and the link to
  failed events; the count with its window, hidden at zero
- [x] 6.7 Sheet: Enter opens it and keeps `window`; the event link doesn't; closing returns the focus to the row, or to "View
  all" when the row is gone
- [x] 6.8 Unknown id: "Destination not found" and "Clear filter"

## 7. Verify

- [x] 7.1 `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` pass. Format only the files this change
  touches, and check them with `prettier --check --end-of-line auto` (the checkout has CRLF line endings)
- [x] 7.2 Compare the build with the previous one: Recharts is only in the Dashboard's chunks, and the entry chunk has not
  grown noticeably
- [x] 7.3 Compare with the prototype's "Dashboard" screen: controls, KPI row, chart, panel. Check a 1100 px wide window, 7d
  by hour, the keyboard paths and reduced motion
- [x] 7.4 Manual check against the running backend:
  - the sum of the table's rows equals the KPIs for each window, with no filter, an endpoint and a destination
  - a failing destination moves a bucket from Other to Retry scheduled and then to Dead letter
  - the chart's first and last buckets, and an id that does not exist
- [x] 7.5 `docs/ROADMAP.md`: mark P7 as done, and correct "168" to "up to 169"
