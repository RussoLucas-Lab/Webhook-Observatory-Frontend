## 1. Primitives, atoms and fixtures

- [x] 1.1 Add the primitive via the CLI: `npx shadcn add alert-dialog`. Then (design D13):
  - rewrite any `import { cn } from "cn"` to `@/lib/utils`
  - run `npm uninstall cn` if it was installed
  - confirm that `package.json` gained no dependency and that `button.tsx` was not overwritten
- [x] 1.2 `src/lib/format.ts`: add `formatUtcTime(iso)` (`HH:mm:ss.SSS`, UTC). Tests: microsecond input, null,
  unparsable input
- [x] 1.3 `Timestamp`: add `display="clock"` (monospace, same tooltip). `Countdown`: add `aria-live="off"`. Tests for
  both, including a `Countdown` inside a `Banner`
- [x] 1.4 `src/components/common/ConfirmDialog.tsx`, presentational, on `AlertDialog`:
  - title, description, extra content, both labels, `pending`, `confirmDisabled`, `onConfirm`, `onOpenChange` and a
    focus-return callback
  - confirm is a plain `Button` that doesn't close the dialog
- [x] 1.5 `ConfirmDialog` tests: confirm keeps it open, initial focus on dismiss, `pending` blocks Escape and both
  buttons, `confirmDisabled`, focus return
- [x] 1.6 `src/test/fixtures.ts`: add the three §12 attempts, plus a success, a permanent error, an in-progress, an
  empty-excerpt and an HTML-excerpt attempt, and an `attemptList(items)` helper
- [x] 1.7 Add `ConfirmDialog` and the clock `Timestamp` to the dev-only Foundations page

## 2. Pure helpers

- [x] 2.1 `src/features/deliveries/detail/delivery-text.ts`:
  - `deliveryNotice(delivery, destination)`: `paused`, `retry`, `waiting`, `dead_letter` or `none`, with paused first
  - `deadLetterReasonText(reason)`: the spec's table, or null for unknown values (own-property lookup)
  - `footerText(delivery, destination)`: the spec's line per status, with the countdown as a separate part
- [x] 2.2 Tests:
  - the notice for all six statuses, both paused cases, an unresolved destination and an unknown status
  - every known reason, an unknown one and `"toString"`
  - every footer line, including `attempt 3 of 5` for 2 used attempts
- [x] 2.3 `replay-options.ts`: add the preselection for a given destination (active → selected, otherwise null, with no
  fallback). Tests for active, disabled and missing destinations

## 3. Data hooks

- [x] 3.1 `use-resource-index.ts`: `useProjectDestinations` accepts `undefined` and is disabled until the id is known.
  Tests: no request while undefined, one request in total on a cold index, one refresh on a warm index
- [x] 3.2 `use-event-detail.ts`: extract `eventDetailOptions(id)` (key and query function) and reuse it in
  `useEventDetail`. Existing tests stay green
- [x] 3.3 `src/api/hooks/use-delivery-detail.ts`, queries (design D4, D5):
  - `useDelivery(id)`: `enabled: isUuid(id)`, 2 s interval through `shouldPoll`, no background polling
  - `useDeliveryAttempts(delivery)`: enabled after the delivery loads, the same polling conditions, and cancel plus
    invalidate when `updated_at` changes
- [x] 3.4 Tests for 3.3 with fake timers:
  - polls every ~2 s while open, stops on each terminal status, on a 404 and with Live off, and resumes with Live on
  - exactly one more attempts request after the terminal response, then none
  - an attempts request in flight at the transition is discarded, also when it is the first load
  - no attempts request when the delivery answers 404
- [x] 3.5 `useCancelDelivery(delivery)`: `meta.errorToast: false`, `onMutate`, `onSuccess` and `onError` as in D10.
  Tests:
  - one `POST` without a body
  - the cache holds the returned delivery at once, and a stale in-flight poll can't overwrite it
  - the delivery, attempts, event, event lists and delivery lists are invalidated
  - 404, 409 and network errors refetch the delivery; a 500 does not
- [x] 3.6 `useLoadEventForReplay(delivery)`: a mutation around `ensureQueryData(eventDetailOptions(event_id))`. Tests: a
  cached event sends no request, a 404 invalidates the delivery, other errors show one toast with the request id

## 4. Attempt timeline

- [x] 4.1 `AttemptTimeline.tsx`: the numbered `<ol>` with connector line, badge, `HttpStatus`, duration, clock times,
  error chip and message, and the abandoned explanation
- [x] 4.2 Response excerpt: the collapsible section with `aria-expanded`, `TextViewer` with a smaller maximum height,
  "Empty response body", and toggle state by attempt id
- [x] 4.3 Skeleton, empty ("No attempts yet", "Cancelled before the first attempt") and inline error states with Retry
- [x] 4.4 Tests:
  - the §12 attempts, in order, with the expected values
  - success without error fields, a permanent error, an unknown code and an in-progress attempt
  - the abandoned explanation together with the server message
  - excerpt toggle kept after new data, an HTML excerpt shown as text, empty versus null excerpt
  - the empty states and the error state

## 5. Delivery detail and full page

- [x] 5.1 `DeliveryHeader.tsx` and `DeliveryMeta.tsx`: id, badge, replay tag and the six metadata values with their
  links (names with short-id fallback)
- [x] 5.2 `DeliveryBanner.tsx` (one banner from `deliveryNotice`, Cancel in the cancellable ones) and
  `DeliveryFooter.tsx`
- [x] 5.3 `DeliveryDetail.tsx`: data and states for both variants (skeleton, invalid id, 404 over stale data from either
  query, first-load error, network error), fresh destinations (D7) and `reportUpdated`
- [x] 5.4 `DeliveryDetailPage.tsx` and the router: lazy route, `DeliveryDetailScreen` and its `ScreenName` removed, and
  `router.test.tsx` moved to a valid UUID with stubbed routes
- [x] 5.5 Page tests, preloading the lazy module at the top of the file:
  - header, metadata and links for the §12 dead letter, and an unresolved destination
  - banner and footer for every status, both paused cases without a countdown, known and unknown reasons
  - paused appears after the fresh destinations request
  - 404 on load, on a poll, and from the attempts; a 500 with request id and Retry; a network error with the global
    banner; a poll failure that keeps the data; a 401 that goes to Connect; an invalid id that sends no request
  - an attempts failure that keeps the header and actions
  - polling to a terminal status with the final attempts fetch

## 6. Cancel

- [x] 6.1 `CancelDeliveryDialog.tsx`, mounted by `DeliveryDetail`:
  - the consequence text, "Keep delivery" and "Cancel delivery"
  - the busy state, and the "no longer cancellable" note with the current status
  - inline errors for 409, network and other failures with the request id; a 404 closes it with a toast
  - focus return to Cancel, or to Replay event when Cancel is gone
- [x] 6.2 Tests:
  - Cancel offered only for `pending` and `retry_scheduled`, paused included
  - Keep sends nothing; confirming sends one `POST`; Escape is ignored while in flight
  - success: toast, "Cancelled" badge, Cancel gone, focus on Replay event, polling stopped
  - the 409 race: detail and request id shown, delivery and attempts refetched, confirm disabled on `processing` and
    enabled again on `retry_scheduled`
  - a poll that returns `processing` while the dialog is open
  - 404, network error (then a successful second try) and 500, each without a duplicate toast

## 7. Replay from a delivery

- [x] 7.1 `ReplayDialog.tsx` (D11): narrow the `event` prop, add `fromDelivery`, the "View delivery" toast action, the
  delivery refresh on 404, and the new unknown-outcome text. The event detail keeps its behaviour
- [x] 7.2 Wire Replay event in `DeliveryDetail`: load the event on click, busy label, open the dialog, focus return
- [x] 7.3 Tests:
  - no event request before the click, and none when the event is cached
  - this delivery's destination is preselected; nothing is preselected when it is disabled
  - a 201 toast whose "View delivery" navigates to the new delivery
  - an event 404 and a replay 404 show the delivery's retention state; an event 500 shows a toast and no dialog
  - the event detail's own replay tests still pass

## 8. Side sheet

- [x] 8.1 `use-delivery-sheet.ts` (D3): `deliveryId` (valid UUIDs only), `open` (push with state, record the opener) and
  `close` (back, or replace without the state)
- [x] 8.2 `DeliverySheet.tsx`: the shadcn `Sheet`, 520 px and capped to the viewport, token surfaces, fixed header and
  footer with a scrolling timeline, accessible name, "Open full page", reduced motion, the last id kept while closing,
  content keyed by id, focus returned to the opener
- [x] 8.3 `EventDetailPage.tsx`: mount the sheet and pass `open` to `DeliveriesPanel`. Replace the test that expected the
  navigation to `/deliveries/:id`
- [x] 8.4 Tests:
  - Enter on a row opens the sheet, with the path unchanged and `?tab=` kept
  - Back closes it; closing and then Back goes to the Events list
  - a shared link opens it and closing removes the parameter; `?delivery=abc` is ignored
  - Escape returns the focus to the row, and closes only the confirmation when that is open
  - a 404 inside the sheet leaves the event page as it was
  - "Open full page" navigates to `/deliveries/<id>`
  - cancelling in the sheet refetches the event under it

## 9. Verify

- [x] 9.1 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test` and `npm run build` all pass, and
  `dist/` contains no Foundations code
- [x] 9.2 Compare with the prototype's "Delivery sheet" (dev server, stubbed or real data): header, metadata, banner,
  timeline and footer. Check the full page and the sheet at tablet width, keyboard paths, focus return from nested
  dialogs, and reduced motion
- [x] 9.3 Manual check against the running backend (seeded with Bruno or curl, `ALLOW_PRIVATE_DESTINATIONS=true`):
  - a destination that answers 500: attempts appear live, the countdown runs, it ends in dead letter with the reason,
    and the last attempt shows its final result without a reload
  - a 404 destination (`non_retryable_response`) and an unreachable one (no excerpt)
  - a slow destination: the `processing` state with the pulsing attempt
  - cancel while `retry_scheduled`, and while paused
  - the 409 race: open the confirmation, let the worker claim the delivery, then confirm
  - disable the destination with curl, open the delivery (paused), enable it, and watch it resume
  - replay from a dead letter and open the new delivery from the toast
  - an unknown UUID (retention state), and the API stopped (unreachable, not a server error)
- [x] 9.4 `docs/ROADMAP.md`: mark P5 as done, keeping the uncommitted edit already in that file
