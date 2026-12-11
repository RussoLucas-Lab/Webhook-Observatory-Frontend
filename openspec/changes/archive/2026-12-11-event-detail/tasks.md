## 1. Primitives, tokens and fixtures

- [x] 1.1 Add shadcn primitives via the CLI: `npx shadcn add tabs dialog radio-group`. Then:
  - rewrite any `import { cn } from "cn"` to `@/lib/utils`
  - run `npm uninstall cn` if it was installed
  - confirm `package.json` gained no dependency besides the existing `radix-ui`
  - map any new CSS variables to existing tokens
- [x] 1.2 `src/styles/globals.css`:
  - add `--wo-syntax-{key,string,number,boolean,null,punctuation,line-number}`. `string` (`#7fd1a8`) and `boolean`
    (`#c792ea`) are new hex values; the rest alias existing tokens; `number` has its own token
  - expose them as `--color-syntax-*` in `@theme inline`
  - check that the `no-hex` test still passes
- [x] 1.3 `src/test/fixtures.ts`: add the §12 `EventDetail` (`a80f3c21…`), the four "other state" deliveries, a
  binary detail (`body_base64: "iVBORw=="`), an empty-body detail, and an `eventDetail(overrides)` helper
- [x] 1.4 Move the UUID regex from `src/features/events/filters.ts` to a shared `isUuid` in `src/lib/utils.ts` (or
  `format.ts`) and reuse it in the filters, keeping their tests green

## 2. JSON tokenizer and viewers

- [x] 2.1 `src/lib/json-tokens.ts`:
  - `parseJsonTree(text)` returns a `JsonNode`; object entries are kept as an ordered list (duplicates allowed),
    and numbers keep their `raw` text
  - strict escapes, including `\uXXXX` and surrogate pairs
  - `JsonSyntaxError` with an offset; no partial results
  - a 512-level depth cap
  - no `eval`
- [x] 2.2 Tests:
  - the §12 body
  - `12345678901234567890` and `1.0` kept as text
  - duplicate keys in order
  - escapes and unicode
  - empty object and array
  - trailing comma, single quotes and truncated input rejected
  - over-deep nesting rejected
- [x] 2.3 `src/components/common/JsonViewer.tsx`, presentational (props: tree, `collapseDepth`, `childLimit`,
  `className`):
  - recursive rows using the syntax tokens
  - toggle buttons with `aria-expanded` and a "Collapse/Expand <path>" label
  - `{ N keys }` / `[ N items ]` summaries
  - "Show N more"
  - text children only
- [x] 2.4 `src/components/common/TextViewer.tsx`: verbatim `<pre>` lines, a `select-none` line-number gutter, bounded
  height with its own scroll, wrapping, and `lineLimit` with "Show all N lines"
- [x] 2.5 Tests:
  - JsonViewer: collapse and expand with `aria-expanded`, `collapseDepth`, child limit and "Show more", number raw
    text shown
  - TextViewer: verbatim text, line limit and reveal, line numbers not part of the text content
- [x] 2.6 Add JsonViewer and TextViewer samples to the dev-only Foundations page

## 3. Pure feature helpers

- [x] 3.1 `src/features/events/detail/body.ts`:
  - `classifyBody(event)` returns `empty | binary | json | text`. It checks JSON content types (`+json`,
    parameters, case) and the `{` / `[` sniff
  - `downloadFilename(id, contentType)` picks `json`, `txt`, `xml`, `html`, `csv` or `bin`
  - `LARGE_BODY_BYTES = 100 * 1024`
- [x] 3.2 `src/features/events/detail/delivery-timing.ts`: `deliveryTiming(delivery, destination)` returns
  countdown ("retry in" / "due in"), paused, processing, completed or none, using `hasCountdown` and
  `deliveryDisplayStatus`
- [x] 3.3 `src/features/events/detail/polling.ts`: `hasOpenDeliveries(event)` and
  `shouldPoll(data, error, live)`. A 404 stops polling, and the predicate ignores `overall_status`
- [x] 3.4 `src/features/events/detail/replay-options.ts`:
  - `buildReplayOptions(destinations, linkedIds)`: linked first, then by name; `selectable` = active
  - `preselect(options, deliveries)`: the latest dead-letter destination if selectable, else the first selectable
    linked one, else null
- [x] 3.5 Tests for 3.1–3.4:
  - every body kind, including the broken-JSON fallback input
  - the filename table
  - timing for all six statuses plus paused and an unresolved destination
  - polling on a `failed` rollup with an open replay, on all-terminal deliveries, with Live off, and on a 404
  - option ordering, disabled not selectable, the three preselection cases, and all destinations disabled

## 4. Data hooks

- [x] 4.1 `src/api/query-keys.ts`: add `endpoints.destinations(id)`, and update the query-keys test
- [x] 4.2 `src/api/hooks/use-resource-index.ts`:
  - export `fetchAll`
  - add `useProjectDestinations(projectId, { fresh })`, which shares `queryKeys.projects.destinations(id,
    {all:true})` and uses `refetchOnMount: "always"` when `fresh`
  - tests: a cache hit without `fresh`; with `fresh`, one refetch that updates `useResourceIndex().destinations`
    status
- [x] 4.3 `src/api/hooks/use-event-detail.ts`:
  - `useEventDetail(id)`: `enabled: isUuid(id)`, a `refetchInterval` from `shouldPoll` at 2000 ms with
    `useLive().live`, `refetchIntervalInBackground: false`
  - `useLinkedDestinations(endpointId)`: all pages
  - `useDownloadEventBody(id)`: a blob request, object URL, temporary anchor and `revokeObjectURL` in `finally`; a
    404 invalidates the detail
  - `useReplayEvent(eventId)`: `meta.errorToast: false`. On success: append the delivery to the cached detail,
    invalidate `events.detail`, `events.lists()` and `deliveries.lists()`
- [x] 4.4 Hook tests with `stubFetch` and fake timers:
  - polling every ~2 s while a delivery is open
  - polling stops after an all-terminal response
  - no polling while Live is off
  - polling stops on 404
  - Download sends the `Authorization` header and saves with the built filename
  - replay sends exactly `{destination_id}`

## 5. Event detail screen

- [x] 5.1 `src/features/events/detail/EventDetailPage.tsx`:
  - the invalid-UUID state
  - the loading skeleton (header, meta, tabs, panel)
  - `NotFoundState` on 404, taking precedence over stale data
  - `ErrorState` with detail, request id and Retry
  - the 1.25fr / 1fr two-column layout from the prototype
  - `reportUpdated(dataUpdatedAt)`
- [x] 5.2 `EventHeader.tsx`: `IdChip` (title size, mono), event `StatusBadge`, `RecoveredMarker`, and a primary
  Replay button that opens the dialog
- [x] 5.3 `EventMeta.tsx`:
  - a `MetaGrid` with Endpoint → project links (resolved names, short-id fallback), Received `Timestamp`, method,
    content type, size (`formatBytes`), source IP and external id
  - `—` for nulls; mono values
- [x] 5.4 `EventTabs.tsx`:
  - shadcn `Tabs` controlled by `?tab=` (`body` / `headers` / `query`, unknown values fall back to `body`, changes
    use `replace`)
  - Headers and Query through `KeyValueTable`, with the "No headers" and "No query parameters" empty labels
- [x] 5.5 `BodyPanel.tsx`:
  - classification
  - the memoised parse, deferred above `LARGE_BODY_BYTES`, with a skeleton
  - `JsonViewer` (`collapseDepth` 2 when large) or `TextViewer`
  - the "Not valid JSON, shown as text" notice
  - the binary placeholder "Binary content (N)" with Download
  - the empty state "Empty body (0 bytes)"
  - the toolbar, only on the Body tab: Raw `Toggle` (json only, state lifted to the page), Copy (exact body; hidden
    for binary, disabled for empty), Download (busy and disabled while in flight)
- [x] 5.6 `DeliveriesPanel.tsx`:
  - a `SectionCard` "Deliveries · oldest first" in API order
  - two-line rows: destination name, `ReplayTag`, delivery `StatusBadge` via `deliveryDisplayStatus`, `n / max`,
    `ErrorCodeChip` or `—`, and the timing cell (`Countdown` / "paused" / "in progress" / completed `Timestamp`)
  - each row is a `<button>` calling `onOpen(id)`
  - the footer note and the empty state
- [x] 5.7 Router:
  - the `events/:id` route lazy-loads `EventDetailPage`
  - remove `EventDetailScreen` from `screens.tsx` and the `ScreenName` union
  - update the router/app-shell test that expected the Event placeholder
  - the page passes `onOpen = id => navigate("/deliveries/" + id)`

## 6. Replay dialog

- [x] 6.1 `ReplayDialog.tsx`:
  - shadcn `Dialog` titled "Replay event <short id>", with the explanation text
  - `useProjectDestinations(project_id, {fresh:true})` and `useLinkedDestinations(endpoint_id)` mounted only while
    open
  - skeleton rows; an inline load error with request id and Retry
  - the empty project state with a link to `/projects/<id>`
  - a `RadioGroup` of options with "linked" and "disabled" notes; disabled items are not selectable
  - the preselection
  - the "enable a destination first" note when nothing is selectable
- [x] 6.2 Submit:
  - a synchronous `useRef` in-flight guard before `mutate`
  - submit and Cancel disabled with a busy label while pending
  - `onOpenChange` ignores close requests while pending, so Escape and outside clicks do nothing
- [x] 6.3 Outcomes:
  - **201:** close, toast "Replay queued to <name> · <short id>"
  - **409 / 422:** inline danger `Banner` with the detail or the `["body","destination_id"]` field message and a
    copyable request id; refetch the destinations; clear the selection if it is no longer selectable
  - **404:** close, `toastApiError`, and the page shows the retention state
  - **`NetworkError`:** a warning banner that the replay may have been created, and an event refetch
  - **5xx:** inline banner with the request id
  - submit is re-enabled after any error

## 7. Screen tests

- [x] 7.1 Preload `./detail/EventDetailPage` at the top of the test file (avoids the first-test lazy-chunk timeout).
  Render:
  - the §12 detail: header id, Failed + "replayed OK", meta values and links, two delivery rows (the replay row has
    the tag, `1 / 5` and the completion time)
  - an unresolved endpoint showing the short id
  - nullable meta fields showing `—`
- [x] 7.2 Body variants:
  - JSON tree (collapse `customer`, `{ 4 keys }`)
  - Raw toggle showing the original string and `aria-pressed`
  - text body
  - broken JSON notice
  - binary placeholder with no Copy
  - empty body with Copy and Download disabled
  - big array "Show N more"
  - Copy writes the exact body
  - Download success (filename, object URL revoked) and failure (toast with request id, button re-enabled)
- [x] 7.3 Tabs:
  - `?tab=headers` deep link
  - switching tabs replaces the URL
  - `[REDACTED]` styled in Headers and Query
  - multi-value query rows
  - the Body toolbar is hidden on the other tabs
- [x] 7.4 Deliveries panel:
  - the paused row (disabled destination in the index): no countdown
  - the retry_scheduled countdown and `timeout` chip
  - an unknown `last_error_code` renders
  - the empty panel
  - Enter on a row navigates to `/deliveries/<id>`
- [x] 7.5 Polling and states:
  - a `failed` rollup with an open replay polls, then stops once all are terminal
  - Live off stops polling
  - a 404 on the first load shows the retention state
  - a 404 mid-poll switches to the retention state
  - a 500 shows the error with request id, and Retry works
  - a poll 500 keeps the data
  - an invalid id sends no request
- [x] 7.6 Replay dialog:
  - ordering: linked first, disabled dimmed and not selectable
  - preselection of the dead-letter destination
  - all destinations disabled: submit disabled
  - empty project
  - the destinations are re-requested on open
  - a double click sends one POST
  - in flight: submit and Cancel disabled, and Escape is ignored
  - 201: dialog closes, toast, new pending row, polling resumes
  - 409: detail and request id inline, destinations refetched, selection cleared
  - 422: field message inline
  - 404: retention state
  - network error: warning shown and the event refetched

## 8. Verify

- [x] 8.1 `npm run typecheck`, `npm run lint` and `npm run test` pass, `npm run format:check` is clean, and
  `npm run build` succeeds (no `/_foundations` code in `dist/`)
- [x] 8.2 Optional UI check without an API key: Playwright `page.route` stubs serving the §12 detail. Check the
  layout against the prototype (header, meta grid, the 1.25fr / 1fr split, tab bar toolbar) and keyboard paths
  (tabs, JSON toggles, delivery rows, dialog radio group, focus trap and return)
- [x] 8.3 Manual check against the running backend (seed via Bruno/curl, `ALLOW_PRIVATE_DESTINATIONS=true`):
  - JSON, text, binary and empty bodies, plus a ~1 MiB body (the first paint isn't blocked)
  - Download filenames
  - `[REDACTED]` headers
  - a dead-lettered event replayed to a fixed destination: the replay row appears, polling runs until it is
    terminal, and "replayed OK" shows
  - replay to a just-disabled destination returns 409 inline
  - a paused delivery
  - the retention 404 for an unknown UUID
  - reduced motion
