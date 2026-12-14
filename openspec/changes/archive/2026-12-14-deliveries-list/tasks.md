## 1. Groundwork (no visible change except the countdown fix)

- [x] 1.1 `src/lib/status.ts`: `hasCountdown` is false for every paused delivery (D15). Update `status.test.ts` and the
  `deliveryTiming` tests, with a `retry_scheduled` delivery to a disabled destination
- [x] 1.2 Move `delivery-timing.ts` and its tests to `src/features/deliveries/`, and extract `TimingCell` from
  `DeliveriesPanel.tsx` into `DeliveryTimingCell.tsx`. The panel imports both
- [x] 1.3 Move `compareInstants`, `newIds`, `hasGap` (generic over the timestamp) and `useHighlight` to
  `src/features/live/` (D2). The Events list uses them, and its tests pass with only import changes
- [x] 1.4 `src/api/query-keys.ts`: add `deliveries.head(params)` under `deliveries.lists()`, with a test
- [x] 1.5 `use-resource-index.ts`: add `useDestinationOptions()` (sorted, disabled included), with tests
- [x] 1.6 `src/test/fixtures.ts`: a delivery per status, a `deliveryItem(n, createdAt, overrides)` builder, a
  `deliveriesPage(items, nextCursor)` helper and a stats overview sample from EXPLORE §12

## 2. Filter model (pure)

- [x] 2.1 `src/features/deliveries/filters.ts`: `DeliveriesFilters`, `parseFilters`, `serialiseFilters` (keeps unrelated
  parameters), `clearFilters` (keeps `status`), `hasActiveFilters` (ignores `status`), `toApiQuery`
- [x] 2.2 `use-deliveries-filters.ts`: read from the URL, push on change, `replace` to clean invalid values
- [x] 2.3 Tests: round trip for every key, invalid status and UUIDs dropped, `delivery` kept, "Clear all" keeps the status

## 3. Data hooks

- [x] 3.1 `src/api/hooks/use-deliveries.ts`: `useDeliveriesInfinite` (limit 50, `staleTime` 30 s, no interval or focus
  refetch) and `useDeliveriesHead` (Live interval, seeded from the first page, not in the background)
- [x] 3.2 `src/api/hooks/use-dead-letter-count.ts` (D9): stable key, `from` computed per request, destination filter,
  disabled with an event filter, 30 s while Live is on
- [x] 3.3 `useCancelDelivery`: invalidate `deliveries.lists()` on 404, 409 and network errors too. Update its tests that
  list the exact invalidated keys
- [x] 3.4 Tests with `stubFetch`:
  - "Load more" sends the cursor and the same filters
  - the head polls without a cursor only while Live is on, and the first load sends one request
  - a tab reopened after 30 s refetches its pages, and before that it does not
  - the count request has `from` with `Z` and the destination, and is not sent with an event filter

## 4. Live merge (pure)

- [x] 4.1 `src/features/deliveries/live-merge.ts` (D5–D7): merge by id where the later `updated_at` wins, tie order,
  sorting, accumulated rows, the status rule, the head window rule, returning rows, added ids and gap
- [x] 4.2 Tests:
  - update in place; an older copy never overwrites a newer one; the last opened delivery wins a tie
  - a row missing from a partial head leaves; a row below a full head's window stays; one inside the window leaves
  - a row that left stays hidden while only old copies exist, and returns with a newer one
  - rows that slid out of the head because newer ones arrived stay
  - a gap merges nothing and removes nothing; a tab whose rows all changed between two polls is not a gap
  - microsecond timestamps, and equal `created_at` values ordered by id

## 5. Screen

- [x] 5.1 `DeliveriesTabs.tsx` (D8, D9): seven tabs with manual activation, the dead-letter badge and its accessible name,
  and a ref to the selected tab for focus
- [x] 5.2 `DeliveriesFilterBar.tsx` (D10): destination menu, event id input with its linked error, chips, "Clear all"
- [x] 5.3 `DeliveriesTable.tsx` (D11): the eight columns, the stretched main control, event link and copy, timing cell,
  Cancel and Replay, and the highlight. One `useResourceIndex()` for the whole table
- [x] 5.4 `DeliveriesPage.tsx`: header, tabs, filters, merged view, gap notice, `LoadMore`, every loading, empty and error
  state, and `reportUpdated`
- [x] 5.5 Mount `DeliverySheet` on the page, with the selected tab as the focus fallback, and pass the last opened delivery
  to the merge
- [x] 5.6 Router: lazy load `DeliveriesPage` on `deliveries`, and remove `DeliveriesScreen`. Update the tests that expect
  the placeholder

## 6. Row actions

- [x] 6.1 `RowActionDialogs.tsx` (D12): mounted once on the page, independent of the rows
- [x] 6.2 Cancel: `CancelDeliveryDialog` fed by `useDelivery(id)` with the row as fallback
- [x] 6.3 Replay: load the event (one at a time, busy state), then `ReplayDialog` with `fromDelivery`. On an event 404, a
  toast and a refresh of the lists
- [x] 6.4 Focus after closing (D14): opener, then the row's Replay button, then the selected tab

## 7. Screen tests

- [x] 7.1 Tabs and filters: each tab sends its `status`; arrows don't select; Back restores the tab; deep link; invalid
  URL values; destination chip; event id accepted and rejected; "Clear all" keeps the tab
- [x] 7.2 Count: shown only on Dead letter, filtered by destination, hidden at zero, with an event filter and on a 500
- [x] 7.3 Rows: one per status, paused without countdown, replay tag, unknown error code, unresolved destination
- [x] 7.4 Opening: Enter opens the sheet and keeps `status`; the event link, copy and actions don't open it; closing
  returns the focus to the row, or to the tab when the row is gone; the row follows the sheet's data
- [x] 7.5 Live: a new row is highlighted; a row leaves its tab; loaded pages stay; Live off sends nothing; the gap notice
  and "Show latest"
- [x] 7.6 Cancel: visibility per status; success in All and in a status tab with Live off; claimed while confirming, with
  the row gone and the dialog open; 409 and 404 refresh the list
- [x] 7.7 Replay: preselected destination; the event is not requested earlier; busy state; event 404 and 500; the new
  delivery appears with Live off
- [x] 7.8 States: skeleton, the empty variants, first page 500 with request id and Retry, "Load more" failure, poll failure

## 8. Verify

- [x] 8.1 `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` pass. Format only the files this change
  touches, and check them with `prettier --check --end-of-line auto` (the checkout has CRLF line endings)
- [x] 8.2 Compare with the prototype's "Deliveries" screen: tabs, filters, columns, actions. Check a 1100 px wide window,
  the keyboard paths and reduced motion
- [x] 8.3 Manual check against the running backend:
  - a destination that answers 500: its row moves from Retry scheduled to Processing and back, and ends in Dead letter
  - cancel from a row, and the race with the worker (409)
  - disable a destination and reload: its rows show Paused without a countdown
  - replay a dead letter and see the new row; check the 7d count
- [x] 8.4 `docs/ROADMAP.md`: mark P6 as done
