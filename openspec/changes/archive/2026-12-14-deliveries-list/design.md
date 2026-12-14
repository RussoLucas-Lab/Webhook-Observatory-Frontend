## Context

`/deliveries` renders a placeholder. The pieces around it exist:
- **P3 (Events list):** URL filters, `FilterBar`, `FilterChip`, `LoadMore`, the infinite query plus polled head, the
  accumulating live view (`advanceLiveView`), and the row highlight.
- **P5 (delivery detail):** `DeliverySheet`, `useDeliverySheet`, `CancelDeliveryDialog`, `useCancelDelivery`,
  `useLoadEventForReplay`, and `ReplayDialog` with `fromDelivery`.
- **P1/P2:** `StatusBadge`, `Countdown`, `ErrorCodeChip`, `ReplayTag`, the resource name index.

`GET /api/v1/deliveries` takes `event_id`, `destination_id`, `status` (one value), `limit` and `cursor`. It returns
`DeliveryRead` items ordered by `created_at` desc, then `id` desc. There are no counts, no date or project filter, and
no "paused" filter.

Two facts shape the design:
- Deliveries change status all the time, and every status tab is a filter on that status. Events only had this problem
  with one optional filter.
- `DeliveryRead` has `updated_at`, and the backend sets it on every claim, outcome and cancel (checked in
  `app/worker/claim.py` and `app/deliveries/service.py`). `EventSummary` has no such field. Two copies of a delivery can
  therefore be ordered by age.

## Goals / Non-Goals

**Goals:**
- A dense table matching the prototype's "Deliveries" screen, usable with the keyboard.
- Status tabs that hold only rows with that status, as far as the API lets the app know.
- Reuse of the P5 sheet and dialogs without forking them.
- Pure, unit-tested logic for filters, merging and leaving rows.

**Non-Goals:**
- See the proposal. Also: no change to how the Events list behaves, and no virtualisation.

## Decisions

**D1. Module layout.** In `src/features/deliveries/`, next to the existing `detail/`:
- `DeliveriesPage.tsx` (route), `DeliveriesTable.tsx`, `DeliveriesTabs.tsx`, `DeliveriesFilterBar.tsx`,
  `RowActionDialogs.tsx`
- `filters.ts`, `use-deliveries-filters.ts`, `live-merge.ts`
- `delivery-timing.ts` and `DeliveryTimingCell.tsx`, moved from `features/events/detail/`; `DeliveriesPanel` imports them
  from here

Data hooks go in `src/api/hooks/use-deliveries.ts` and `use-dead-letter-count.ts`.

**D2. Share the live-list primitives, not the live view.** `compareInstants` (microsecond-safe), `newIds`, `hasGap` and
`useHighlight` move to `src/features/live/` and become generic. Each list keeps its own merge, because the rules differ:
Events never removes a row, Deliveries does. The existing Events tests must pass with only import changes.
*Alternative:* one configurable `advanceLiveView`. Rejected: two sets of rules behind flags is harder to read and puts
a finished screen at risk.

**D3. Filters in the URL.** Keys are `status`, `destination_id` and `event_id`, as in the API. Invalid values are dropped
with `replace`, as in P3. Writing a filter keeps unrelated parameters, including `delivery` (the open sheet). Changing a
tab or a filter pushes a history entry (Q3).

**D4. Two queries, as in P3 D4.**
- `useDeliveriesInfinite(query)`: 50 per page, no interval, no focus refetch.
- `useDeliveriesHead(query)`: the first page, polled at the Live interval (4 s), seeded from the first loaded page, under
  the new key `queryKeys.deliveries.head(params)`, nested in `deliveries.lists()` so that existing invalidations reach it.

One difference: the infinite query has a `staleTime` of 30 s instead of `Infinity`. Returning to a tab after longer than
that refetches its loaded pages, with the cached rows visible meanwhile. Without it, and with Live off, a tab could show
a queue that is several minutes old.

**D5. Merge: the newest copy wins.** The view keeps every row it knows in one map by id. Rows come from three sources:
1. the loaded pages
2. each polled head
3. the delivery the user last opened or acted on, read passively from its detail cache entry

For one id, the copy with the later `updated_at` wins. On a tie, the order is 3, 2, 1. Source 3 keeps a row in step with
its open sheet, which polls every 2 s, and shows a cancel at once, even for a row that no page or head covers any more.

**D6. Leaving rows.** A row leaves the view in two cases:
- its newest copy has a status other than the tab's
- a new head proves it: the row sorts inside the head's window but is not in it. The window is everything when the head
  is not full, otherwise every row at or above the head's last item.

A row that left can come back, because `retry_scheduled` → `processing` → `retry_scheduled` is normal. So the view
remembers the `updated_at` with which each row left, and hides only copies that are not newer than that. A row present
in the current head is always known again, and then only the status rule applies to it.

The "All" tab uses the same rule. There it only removes deliveries deleted by retention.
*Alternative:* keep the rows, as P3 does (its Q2). Rejected for this screen, see Q1.

**D7. Gap.** Same rule as P3 D7, on `created_at`: a full head that overlaps no known row and is entirely newer than them.
The head is not merged and the "Show latest" notice appears. In that case D6 removes nothing, because no known row is
inside the head's window.

**D8. Tabs.** Radix `Tabs` with the `line` variant, as in `EventTabs`, and manual activation: arrow keys move the focus
and Enter or Space selects. Automatic activation would push a history entry and send a request per arrow press. The
filter bar and table are the panel of the selected tab.

**D9. Dead-letter count.** `useDeadLetterCount(filters)` requests `GET /stats/overview` with `from` = now − 7 days and
the `destination_id` filter when set.
- `from` is computed in the query function. The key is `stats.overview({ window: "7d", destination_id })`, so it stays
  stable.
- It is refetched every 30 s while Live is on.
- With an event id filter there is no request and no badge, because stats can't filter by event.
- Zero, loading and error all show no badge. The count is an extra and must not produce an error state.

The badge reads "21 · 7d". The tab's accessible name spells it out: "Dead letter, 21 created in the last 7 days".

**D10. Filter controls.** The prototype shows two inline controls, not P3's "+ Filter" menu, so `FilterBar.leading` holds:
- a "Destination" dropdown menu listing every destination with its project name in muted text, because destination names
  are not unique; disabled ones are marked
- an "event id…" input, applied with Enter, which accepts a full UUID only (the API matches exactly), shows an inline
  error otherwise, and is cleared once applied

Active filters appear as `FilterChip`s, so clearing them works as in Events. "Clear all" keeps the tab (Q4).

**D11. Row markup.** The destination name is a `<button>` stretched over the row, as in `DeliveriesPanel`. The event
link, copy button, time tooltips and action buttons sit above that layer. Activating them never opens the sheet. The
actions are always visible, as in the prototype.

**D12. Row action dialogs live on the page.** `RowActionDialogs` is mounted once, outside the table, and holds the
delivery it acts on. A poll can remove the row while the dialog is open (D6), and the dialog must survive that.
- **Cancel:** renders `CancelDeliveryDialog` with the data from `useDelivery(id)`, falling back to the row until it
  loads. If the worker claims the delivery meanwhile, the dialog says so and disables confirm, as in P5.
- **Replay:** uses `useLoadEventForReplay`, then `ReplayDialog` with `fromDelivery`. The mutation belongs to the page, so
  it survives the row too. One event loads at a time.
- On an event 404 the hook stays silent, because the detail shows the retention state. A list has nowhere to show that,
  so the page adds a toast and refreshes the lists.

**D13. Refresh after an action.** `useCancelDelivery` and `useReplayEvent` already invalidate `deliveries.lists()` on
success, which now refetches the mounted list's loaded pages once. `useCancelDelivery` also does it on 404, 409 and
network errors: in all three the row may be out of date.

**D14. Focus.** After a dialog or the sheet closes, focus returns to the control that opened it. If that control is gone,
a row action falls back to the same row's Replay button, if the row is still there. Otherwise the selected tab gets it.

**D15. `hasCountdown` fix.** It becomes false for every paused delivery. The worker skips disabled destinations, so a
countdown would reach "due" and stay there. `deliveryTiming` already falls through to "paused", so only its tests change.

## Risks / Trade-offs

- [A row disappears while the user is about to click it] → the sheet and dialogs don't depend on the row (D12), and
  Cancel always needs a confirmation. Live can be turned off.
- [Rows below the polled window can be out of date] → they are refreshed on opening, on any action and on returning to
  the tab. A cancel that comes too late answers 409, which refreshes the lists.
- [A delivery that enters a status tab below the head's window is not seen by polling, for example an old delivery that
  becomes a dead letter when 50 newer ones exist] → the API only sorts by `created_at`. It appears on the next refetch
  of the page that contains it.
- [Invalidation refetches every loaded page] → one sequential request per page, only after a user action.
- [Paused depends on the name index, which can be 5 minutes old] → opening a delivery refreshes its project's
  destinations, which also updates the rows. P10 will invalidate the index on change.
- [With a retention longer than 7 days, the count and the tab can differ] → the label says "7d".
- [Refactoring P3 helpers could break the Events list] → D2 moves code only, covered by the existing tests.

## Migration Plan

Frontend only. The `deliveries` route switches from the placeholder to `DeliveriesPage`, and `DeliveriesScreen` is
removed. Rollback is reverting the change.

## Open Questions

- **Q1 (RESOLVED: recommended default accepted). Rows that stop matching a status tab.**
  - *Recommended default:* remove them as soon as the app knows (D6). The tabs are work queues, and a stale row offers a
    Cancel that fails. This differs from the Events list (P3 Q2), where rows stay.
  - *Alternative:* keep them with their last known data, as in Events.
- **Q2 (RESOLVED: recommended default accepted). Default tab.**
  - *Recommended default:* All, as in the prototype. Dead letter is emphasised by its count.
  - *Alternative:* open on Dead letter.
- **Q3 (RESOLVED: recommended default accepted). Browser history for tabs.**
  - *Recommended default:* push an entry, because a tab is a filter here, and filters push in Events.
  - *Alternative:* replace, as the Body / Headers / Query tabs do.
- **Q4 (RESOLVED: recommended default accepted). "Clear all" and the tab.**
  - *Recommended default:* clear the destination and event id, and keep the tab.
  - *Alternative:* also return to All.
- **Q5 (RESOLVED: recommended default accepted). Dead-letter count under a filter.**
  - *Recommended default:* with a destination filter, count that destination only, so the badge agrees with the tab.
    Hide it with an event filter.
  - *Alternative:* always show the global count.

### Source notes (no blocking mismatch)

- M2: the prototype shows counts on four tabs and on the nav item. Decision 2 keeps only Dead letter, labelled "7d".
- The prototype's columns are Status, Destination, Event, Tries, Last error, Next / done, Created and actions. The brief
  lists the same data, and the replay tag sits next to the destination.
- The prototype labels the row action "Replay" and the brief "Replay event". The button reads "Replay" and its accessible
  name includes the event.
- EXPLORE §8 suggests polling this list every 5–10 s. CLAUDE.md sets 3–5 s for lists in Live mode, so it uses the shared
  4 s interval.
- The API has no "paused" filter. Paused deliveries appear under Pending and Retry scheduled.
