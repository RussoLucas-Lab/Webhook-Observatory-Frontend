## Context

**What exists from earlier phases:**
- **P4:**
  - `ReplayDialog` (inline errors, in-flight guard, `returnFocusRef`), `useEventDetail` and `useReplayEvent`
  - the pure helpers `shouldPoll` / `EVENT_POLL_MS`, `deliveryTiming`, `buildReplayOptions` and `preselect`
  - `DeliveriesPanel`, whose rows call `onOpen(id)`. P4's Q5 left that callback so this phase could open a sheet;
    today it navigates to `/deliveries/:id`, which renders the `DeliveryDetailScreen` placeholder
- **P1 and P2:** `StatusBadge` (with the `attempt` kind), `HttpStatus`, `ErrorCodeChip`, `Countdown`, `Timestamp`,
  `MetaGrid`, `SectionCard`, `Banner`, `TextViewer`, the state components, `isPaused`, `canCancel` and `isTerminal`.
  `queryKeys.deliveries.detail(id)` and `.attempts(id)` exist and are unused; `attempts` is nested under `detail`, so
  invalidating the detail covers both.
- **Primitives:** `sheet` and `dialog` are installed. `alert-dialog` is missing.

**API facts** (`openapi.json`, EXPLORE §5.15 and §5.24–27, §7, and the backend source at `b21b7cd`):
- `GET /deliveries/{id}` returns a `DeliveryRead`. It has no names and no event data (G7).
- `GET /deliveries/{id}/attempts` returns `{items}`: not paginated, at most 10, ascending. It answers 404 when the
  delivery is gone.
- `POST /deliveries/{id}/cancel` takes no body. It works only for `pending` / `retry_scheduled`; a delivery that is
  **already cancelled answers 200**, so repeating a cancel is safe. Other statuses answer 409 "Delivery is <status> and
  cannot be cancelled." A row lock settles the race with the worker.
- Claiming, recording a result and lease recovery each update the delivery (`updated_at` included) and its attempt in
  **one transaction**. The one exception is a late result after an expired lease, which rewrites only the attempt.
- `response_excerpt` is null when there was no response, and `""` when the response had an empty body. It is cut at
  2048 bytes with no "truncated" flag.
- Retention never deletes an event that still has an open delivery, so a 404 normally hits terminal deliveries.

**Visual source.** The Claude Design project could not be read over MCP in the proposal session (DesignSync is not
available). The local export, `docs/design/project/Webhook Observatory.dc.html` ("Delivery sheet"), and
`docs/DESIGN_HANDOFF.md` are the visual reference. The export covers the sheet only for a `retry_scheduled` delivery.
The full page, the other statuses, and the loading, empty and error states are **not designed**; they are built from
the same tokens and atoms.

## Goals / Non-Goals

**Goals:**
- Answer "why did it fail and what happens next?" without leaving the event.
- One implementation for the page and the sheet, ready for P6, P7 and P10 to open.
- A timeline that is always complete once the delivery is terminal.
- A cancel flow that is honest about races and unknown outcomes.

**Non-Goals:**
- The Deliveries list (P6), and opening the sheet from the dashboard (P7) or a destination (P10).
- "Retry now", bulk actions, or linking a replay to its original (G14).
- A backoff schedule (M3, G13).
- Type-to-confirm in `ConfirmDialog` (P9 adds it).
- Any new npm dependency.

## Decisions

**D1. Module layout.**
- `src/features/deliveries/detail/` holds:
  - `DeliveryDetailPage.tsx` (route component, default export)
  - `DeliverySheet.tsx` and `use-delivery-sheet.ts`
  - `DeliveryDetail.tsx`: data, states and dialogs, with a `variant` of `page` or `sheet`
  - presentational parts: `DeliveryHeader`, `DeliveryMeta`, `DeliveryBanner`, `AttemptTimeline`, `DeliveryFooter`
  - `CancelDeliveryDialog.tsx`
  - the pure helpers `delivery-text.ts` (`deliveryNotice`, `deadLetterReasonText`, `footerText`)
- Data hooks go in `src/api/hooks/use-delivery-detail.ts`: `useDelivery`, `useDeliveryAttempts`, `useCancelDelivery`
  and `useLoadEventForReplay`.
- `ReplayDialog` stays in `features/events/detail`, because it replays an event.
- The router lazy-loads `DeliveryDetailPage`. `DeliveryDetailScreen` leaves the placeholders.

**D2. Frames.** `DeliveryDetail` renders the same parts in the same order: header, meta, banner, timeline, footer.

| | Sheet (as in the prototype) | Page (not designed) |
|---|---|---|
| Frame | fixed top and footer, the timeline scrolls | page padding, the shell scrolls |
| Metadata | `MetaGrid`, 2 columns | `MetaGrid`, 3 columns |
| Timeline | section label "Attempts" | `SectionCard` "Attempts" |
| Replay event | in the footer | in the header, like the event detail |
| Extra | close, "Open full page" | a "Back to Deliveries" link in the invalid-id and 404 states |

**D3. Sheet state in the URL.** `useDeliverySheet()` returns `{ deliveryId, open(id), close() }`.
- `open` records `document.activeElement` for the focus return, then pushes `?delivery=<id>` with
  `state: { deliverySheet: true }`, keeping the other parameters.
- `close` calls `navigate(-1)` when that state is present. Otherwise it removes the parameter with `replace`.
- The sheet keeps rendering the last id during its exit animation, and its content is keyed by id, so toggles and
  refs never leak between deliveries.
- `EventTabs` already preserves unknown parameters, so `?tab=` and `?delivery=` coexist.
- *Alternative:* component state. It is simpler, but Back would leave the event page, and neither a link nor a reload
  would restore the sheet (Q1).

**D4. Delivery query and polling.**
- `useDelivery(id)`: key `deliveries.detail(id)`, `enabled: isUuid(id)`, `refetchIntervalInBackground: false`.
- `refetchInterval` reuses P4's predicate: `shouldPoll(data && { deliveries: [data] }, error, live)` at
  `EVENT_POLL_MS`. It follows the Live toggle (P4 Q1) and keeps 2 s when paused (P4 Q8).
- The detail calls `reportUpdated(dataUpdatedAt)`.
- The event page under the sheet keeps its own polling, which keeps its row in step with the sheet.

**D5. Attempts follow the delivery.** `useDeliveryAttempts(delivery)` guarantees the final fetch in three steps:
1. It is enabled only once the delivery has loaded, so the first attempts response is never older than the delivery.
2. It polls with the same predicate as the delivery. This also picks up a late result, which does not touch the
   delivery.
3. An effect compares the delivery's `updated_at` with the previous one. On a change it calls `cancelQueries` and then
   `invalidateQueries` for the attempts key.

- Step 3 covers the terminal transition: the delivery and its last attempt are written in one transaction, so a
  request sent after seeing the terminal delivery sees the final attempt.
- `cancelQueries` is needed because TanStack reuses an in-flight **first** load instead of restarting it, even when
  invalidating. `request` already receives the abort signal.
- *Alternatives:*
  - Two independent polls: the last attempts response can be older than the terminal delivery, leaving a timeline
    stuck on "In progress".
  - Keep polling until `attempts.length === attempt_count`: a mismatch would poll forever.
  - One query that fetches both: an attempts failure would hide the delivery.

**D6. 404 wins over stale data.** As in P4 D3, a 404 in either query shows `NotFoundState`, even with cached data. A
404 from the attempts means the same as one from the delivery (the API checks the delivery first).

**D7. Destination status.**
- The name and status come from `useResourceIndex()`, as everywhere else.
- The index can be 5 minutes old, and a wrong "paused" is costly on this screen. So the detail also mounts
  `useProjectDestinations(index.destinations.get(destination_id)?.projectId, { fresh: true })`, which refreshes the
  shared cache entry once.
- That hook gains support for an `undefined` project (`enabled: projectId !== undefined`). On a cold index, the id
  appears when the list has just loaded, so it is not stale and is not fetched twice.
- *Alternative:* `GET /destinations/{id}`: a second source of truth for the same status (Q8).

**D8. Banner.** `deliveryNotice(delivery, destination)` returns `paused`, `retry`, `waiting`, `dead_letter` or `none`,
in that order.
- **Cancel lives in the banner**, where the prototype has it. The three cancellable notices are exactly the cancellable
  statuses, so Cancel is always available when it is allowed.
- **Paused wins over the countdown.** The worker skips disabled destinations, so counting down to `next_attempt_at`
  would promise an attempt that won't happen. `hasCountdown` returns true for a paused `retry_scheduled` delivery, so
  the detail must check `paused` first (Q2).
- `Countdown` gets an explicit `aria-live="off"`, because `Banner` is a `status` live region.
- `deadLetterReasonText` uses an own-property lookup, like `getStatusMeta`, and returns null for unknown values, which
  are then shown raw.

**D9. Timeline.**
- An `<ol>` with the prototype's numbered 22 px dots and connector line, oldest first.
- Times use `Timestamp display="clock"` (UTC, milliseconds). Attempts are often less than a second long, so "2m ago →
  2m ago" would say nothing. The tooltip has the full UTC date, which matters when a delivery crosses midnight (Q3).
- The excerpt uses `TextViewer` with a smaller maximum height. It is shown verbatim, not as a JSON tree: it may be cut
  mid-document, and then it would not parse.
- Excerpts start expanded, as in the prototype. Toggles are stored in a map keyed by attempt id (Q7).

**D10. Cancel.**
- **`ConfirmDialog`** (`components/common`) wraps the shadcn `alert-dialog` (CLI). Confirm is a plain `Button`, because
  Radix's action closes the dialog before the request answers.
- **Placement:** `CancelDeliveryDialog` is mounted by `DeliveryDetail`, not by the banner. The banner disappears when
  the status changes, and the dialog must survive that to explain it.
- **Mutation:** `useCancelDelivery(delivery)` has `meta: { errorToast: false }`.
  - `onMutate`: `cancelQueries(deliveries.detail(id))`.
  - `onSuccess`: `cancelQueries` again (a poll may have started meanwhile), `setQueryData` with the returned delivery,
    then invalidate `deliveries.detail(id)`, `events.detail(event_id)`, `events.lists()` and `deliveries.lists()`.
  - `onError`: invalidate `deliveries.detail(id)` on 404, 409 and network errors.
- **No in-flight ref**, unlike replay: cancelling twice is harmless, so `isPending` is enough.
- **409:** the dialog stays open with the server's `detail` and the request id. The refetched status decides whether
  confirm is enabled again (Q5).
- **Focus after closing:** the Cancel button if it is still mounted, otherwise Replay event.

**D11. Replay from a delivery.**
- The dialog needs the event's `project_id` and `endpoint_id`, which a delivery doesn't carry (G7). The only source is
  `GET /events/{id}`, which includes the body (up to 1 MiB).
- So the event is loaded **on click**. `useLoadEventForReplay` is a mutation around
  `queryClient.ensureQueryData(eventDetailOptions(event_id))`, with the query options extracted from `useEventDetail`.
  From the sheet, the event is already cached and the dialog opens at once. The mutation shows its own error toast, and
  a 404 invalidates the delivery instead.
- `ReplayDialog` changes:
  - `event` is narrowed to `Pick<EventDetail, "id" | "project_id" | "endpoint_id" | "deliveries">`
  - a new optional `fromDelivery: { id, destinationId }` selects the other preselection rule, adds the "View delivery"
    toast action, and also invalidates that delivery on a 404
  - the unknown-outcome text says "Check the event's deliveries", because the panel may not be on screen
- A disabled destination preselects nothing. Silently choosing another one would be wrong for an action that is not
  idempotent (Q4).

**D12. Tests.**
- Screen tests use `renderApp` with `stubFetch` and the §12 samples, and import the lazy page at the top of the file
  (P3 gotcha).
- Polling tests use fake timers with `shouldAdvanceTime`. The in-flight race uses a handler that resolves on demand.
- History tests use `router.navigate(-1)` on the memory router.
- Error tests for a first load need three failing responses, because 5xx is retried twice (P4 gotcha).
- `router.test.tsx` uses `/deliveries/abc12345-0000` and expects the placeholder heading. It moves to a valid UUID with
  stubbed delivery routes.

**D13. shadcn CLI hygiene.** After `npx shadcn add alert-dialog`, repeat P4's D14: rewrite `import { cn } from "cn"` to
`@/lib/utils`, uninstall `cn` if it was added, and check that `package.json` gains no dependency and that `button.tsx`
was not overwritten.

## Risks / Trade-offs

- [The event page keeps polling under the sheet and re-downloads the event body] → It already did so before the sheet
  opened, only while a delivery is open. Pausing it would leave stale rows behind the sheet.
- [Two small requests every 2 s instead of one] → Attempts are at most 10 rows of about 2 KB, and only while open.
- [A late result that arrives after a terminal status is not shown until the detail is reopened] → It is rare (a worker
  stalled past its 60 s lease on the last attempt) and does not change the delivery. Polling a terminal delivery would
  break the stop rule.
- [Loading the event for Replay can download up to 1 MiB] → Only on click, and cached from the event page. Embedding
  `project_id` in deliveries (G7) would remove it.
- [The destination is disabled while the detail is open] → The detail shows the old status until the index refreshes.
  P10's edits will invalidate that cache. The countdown then reads "due", which is still true.
- [Browser clock skew makes countdowns drift] → It affects every countdown in the app. The status comes from the server.
- [Nested Radix dialogs (sheet, then confirm or replay)] → Radix stacks layers. The spec has scenarios for Escape and
  focus return, and the manual check covers them.
- [`navigate(-1)` on close depends on history state] → That state is set only by `open` and survives a reload. A shared
  link has none and uses the replace path.

## Migration Plan

Frontend only:
- `/deliveries/:id` switches from the placeholder to `DeliveryDetailPage`.
- Event detail rows open the sheet. Existing `/deliveries/:id` links keep working.
- Tests that expected the placeholder or the navigation are updated.

No data migration. Rollback is reverting the change.

## Open Questions

- **Q1 (RESOLVED: recommended default accepted). Where the sheet state lives.**
  - *Recommended default:* in the URL (`?delivery=<id>`), pushed on open, so Back closes it and links work.
  - *Alternative:* component state, with the full page as the only linkable view.
- **Q2 (RESOLVED: recommended default accepted). Countdown for a paused `retry_scheduled` delivery.** The status system and P4's panel still count down ("retry
  in" or "due") next to a Paused badge, so a row and its sheet would differ.
  - *Recommended default:* the detail never counts down when paused, and the panel stays as it is in this change. Fix
    `hasCountdown` and the panel in a small follow-up before P6 reuses them.
  - *Alternative:* fix `hasCountdown` here, which adds a `status-system` delta and a panel change.
- **Q3 (RESOLVED: recommended default accepted). Attempt times.**
  - *Recommended default:* UTC clock times with milliseconds, as in the prototype, with the full date in the tooltip.
    This is an exception to the "relative times" convention, for the timeline only.
  - *Alternative:* relative times with a UTC tooltip, as everywhere else.
- **Q4 (RESOLVED: recommended default accepted). Replay preselection from a delivery.**
  - *Recommended default:* this delivery's destination if it is active, otherwise nothing.
  - *Alternative:* fall back to P4's rule (latest dead letter, then first linked).
- **Q5 (RESOLVED: recommended default accepted). Cancel 409 presentation.**
  - *Recommended default:* keep the dialog open with the server's message, and disable confirm if the delivery is no
    longer cancellable.
  - *Alternative:* close the dialog and show an error toast with the request id.
- **Q6 (RESOLVED: recommended default accepted). After a replay from a delivery.**
  - *Recommended default:* stay on the current delivery, with "View delivery" in the toast.
  - *Alternative:* go to the new delivery automatically.
- **Q7 (RESOLVED: recommended default accepted). Response excerpts at first.**
  - *Recommended default:* all expanded, as in the prototype.
  - *Alternative:* only the latest one expanded, which is shorter for deliveries with up to 10 attempts.
- **Q8 (RESOLVED: recommended default accepted). Freshness of the destination status.**
  - *Recommended default:* one refresh of the project's destinations when the detail opens.
  - *Alternative:* rely on the index alone (up to 5 minutes stale), or also refresh on every poll.
- **Q9 (RESOLVED: recommended default accepted). "Open full page" in the sheet.** The prototype has no such control, but the brief wants both frames.
  - *Recommended default:* an icon link in the sheet header.
  - *Alternative:* no control; the page is reached only by URL and from the replay toast.

### Source notes

**Scope**
- Roadmap P5 is exactly this change, and the list is a separate phase (P6), so there is no conflict. Of the "any list"
  in the roadmap, only the event's deliveries panel exists today.

**Design vs API (nothing is faked)**
- M3: the prototype's footer shows "backoff 5s → 10s → 20s → 40s". The API doesn't expose the schedule (G13), so the
  footer shows the countdown and the attempt number (decision 3).
- M4: the prototype shows `dlv_c04e91a7`. The ids are bare UUIDs.
- The prototype's messages include details the API doesn't return ("Internal Server Error", "no response within 10000
  ms"). `error_message` is a fixed sentence per code, and is shown as received.
- The prototype shows an abandoned attempt ending in "→ —". The API sets `finished_at` when it abandons an attempt, so
  the end time is shown and only the duration is `—`.
- The prototype formats a duration as "10,000 ms". `formatDuration` gives "10.0 s", as in the rest of the app.

**Docs vs API**
- The label "first 2 KB of response" is always true, but the UI can't tell whether the text was cut (no flag).
- The §12 attempts sample has 3 attempts for a delivery with `attempt_count` 5, and its third attempt finishes after
  the delivery's `completed_at`. It is sample data only, but it is why the timeline never checks the count.
- EXPLORE §5.27 says that cancelling an already cancelled delivery returns 200. `openapi.json` doesn't mention it; the
  backend source confirms it.

**Docs vs code**
- `hasCountdown` and the paused rule disagree for `retry_scheduled` (Q2).
