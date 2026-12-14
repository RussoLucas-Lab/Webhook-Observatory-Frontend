## Why

The event detail (P4) shows that a delivery failed, but its rows open a placeholder. The operator can't see why it
failed (which attempt, which HTTP status, what the destination answered) or stop a delivery that is still waiting. The
delivery detail completes the debug-and-recover flow (roadmap phase P5, `delivery-detail`) and gives P6, P7 and P10 a
sheet to open from their own lists.

## What Changes

- **Delivery detail, one set of components in two frames:**
  - a full page at `/deliveries/:id`, replacing the placeholder
  - a 520 px side sheet over the current page, stored in the URL as `?delivery=<id>`, so it can be linked and the
    browser's Back closes it
- **Header and metadata:**
  - short id with copy, status badge (with the derived **paused**) and replay tag
  - destination and event links, attempts `n / max`, last error code, created and completed
- **Status banner**, at most one:
  - retry scheduled, with a live countdown
  - waiting for a worker (`pending`)
  - paused because the destination is disabled, with no countdown
  - dead letter, with `dead_letter_reason` in plain words; unknown reasons are shown as received
- **Attempt timeline** from `GET /deliveries/{id}/attempts`, numbered and oldest first:
  - outcome, HTTP status, duration, error code and message, start and end times
  - a collapsible response excerpt, labelled "first 2 KB of response"
  - an animated `in_progress` attempt, and an explanation for `abandoned` ones
- **Cancel**, offered only for `pending` and `retry_scheduled`:
  - a confirmation dialog explains the consequence
  - a 409 (the worker claimed the delivery first) shows the server's `detail` and refreshes the delivery
- **Replay event** reuses the existing dialog. It preselects this delivery's destination, and the success toast links
  to the new delivery.
- **Footer** in plain words, without a computed backoff schedule (decision 3).
- **Polling** about every 2 s while the delivery is open and Live is on. It stops on a terminal status, after the
  attempts have been fetched once more.
- **States:** skeletons, retention-aware 404, invalid id, error with request id, and a separate error for the attempts.
- **Event detail:** delivery rows open the sheet instead of leaving the page.

Non-goals:
- the Deliveries list, its status tabs and row actions (P6)
- opening the sheet from the dashboard (P7) or the destination screen (P10); they will reuse it
- "retry now", bulk cancel or replay, and linking a replay to its original (G14)
- the backoff schedule (M3 / G13)
- type-to-confirm dialogs (P9)
- any new npm dependency

## Capabilities

### New Capabilities
- `delivery-detail`: the delivery screen content: loading by id, header, metadata, status banner, footer, polling,
  replay entry point, and loading, error and 404 states.
- `delivery-attempts`: the attempt timeline: items, outcomes, times, response excerpts, empty and error states, and
  when attempts are refetched.
- `delivery-cancel`: cancelling a waiting delivery: availability, confirmation, success refresh, and 409, 404, network
  and 5xx handling.
- `delivery-sheet`: the side sheet: URL state, opening and closing, focus, and the link to the full page.

### Modified Capabilities
- `event-detail`: activating a delivery row opens the sheet instead of navigating to `/deliveries/:id`.
- `event-replay`: the dialog can be opened from a delivery. This changes preselection, the success toast, and the
  wording and refresh after errors.
- `ui-atoms`: `Timestamp` gains a clock-time display, `Countdown` is explicitly silent inside live regions, and a
  presentational `ConfirmDialog` is added.
- `value-formatting`: adds a UTC clock-time formatter with milliseconds.
- `name-resolution`: the fresh project destinations lookup accepts a project that is not known yet.

## Impact

- New:
  - `src/features/deliveries/detail/`: page, sheet, header, meta, banner, timeline, footer, cancel dialog, pure helpers
    and tests
  - `src/api/hooks/use-delivery-detail.ts`
  - `src/components/common/ConfirmDialog.tsx`
  - `src/components/ui/alert-dialog.tsx` (shadcn CLI)
- Changed:
  - `src/routes/router.tsx` and `src/features/placeholder/screens.tsx`
  - `EventDetailPage.tsx`, `ReplayDialog.tsx` and `replay-options.ts` in `src/features/events/detail/`
  - `src/api/hooks/use-event-detail.ts` and `src/api/hooks/use-resource-index.ts`
  - `src/lib/format.ts`, and `Timestamp.tsx` and `Countdown.tsx` in `src/components/common/`
  - `src/test/fixtures.ts`, `src/routes/router.test.tsx` and the dev-only Foundations page
- API calls (no backend changes):
  - `GET /api/v1/deliveries/{id}`
  - `GET /api/v1/deliveries/{id}/attempts`
  - `POST /api/v1/deliveries/{id}/cancel`
  - `GET /api/v1/events/{id}`, only when Replay is activated
  - the calls the Replay dialog already makes
- Dependencies: none new. `alert-dialog` uses the installed `radix-ui`.
