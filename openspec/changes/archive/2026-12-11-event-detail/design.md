## Context

**What exists from earlier phases:**
- **P2:** the typed client (`request`, with blob mode via `parseAs: "blob"`), `ApiError` / `NetworkError`, global
  401 and unreachable handling, mutation error toasts with the request id (opt out with
  `meta: { errorToast: false }`), the Live context (`useLive()`, `reportUpdated`), and the name index
  (`useResourceIndex()` maps id → `{ name, projectId, status }`, stale for 5 min).
- **P1 atoms:** `StatusBadge`, `IdChip`, `Timestamp`, `Countdown`, `ErrorCodeChip`, `ReplayTag`, `RecoveredMarker`,
  `KeyValueTable`, `RedactedValue`, `MetaGrid`, `SectionCard`, `EmptyState`, `ErrorState`, `NotFoundState`
  (already says "removed by retention"), skeletons and `CopyButton`. `src/lib/status.ts` has `isTerminal`,
  `deliveryDisplayStatus`, `hasCountdown` and `isRecovered`.
- **P3** added `queryKeys.events.detail(id)` (and an unused `events.deliveries(id)`).
- **Missing:** `JsonViewer` / `TextViewer`, the shadcn `tabs`, `dialog` and `radio-group` primitives, and syntax
  colour tokens. `/events/:id` still renders `EventDetailScreen` from `src/features/placeholder/screens.tsx`.

**API facts (openapi + EXPLORE §5.14–16, §7, §8, §10):**
- `GET /events/{id}` returns `EventDetail`: summary, `delivery_summary`, `headers` (string → string), `query_params`
  (string → string[]), `body` / `body_base64` (exactly one non-null; `""` means empty) and `deliveries` (oldest
  first, not paginated).
- `POST /events/{id}/replay {destination_id}` returns 201 `DeliveryRead`. Errors: 404, 409 (disabled destination)
  and 422 (`["body","destination_id"]`, the destination is not in the event's project). It is **not idempotent**.
- `GET /events/{id}/body` returns the raw bytes. `Content-Disposition` is not exposed to JS (G20).
- `GET /endpoints/{id}/destinations` returns the linked destinations (paginated).
- A dead-lettered event stays `failed` even when a replay is still open.

## Goals / Non-Goals

**Goals:**
- A detail screen that matches the prototype's layout: header, meta grid, a 1.25fr / 1fr two-column body with tabs
  on the left and deliveries on the right.
- A body viewer that is faithful (bytes and number text as received), safe (no `eval`, no HTML injection) and
  responsive with 1 MiB bodies.
- A replay flow that can't send duplicates by accident and explains every failure.
- Pure, unit-tested logic for:
  - body classification
  - the JSON tokenizer
  - the download filename
  - the delivery timing cell
  - replay ordering and preselection
  - the polling predicate

**Non-Goals:**
- The delivery side sheet, attempt timeline and Cancel (P5).
- Deliveries list (P6).
- Editing destinations.
- Bulk replay or "retry now" (G14).
- Body search (G10).
- Virtualisation libraries.
- Any new npm dependency.

## Decisions

**D1. Module layout.**
- `src/features/events/detail/` holds:
  - `EventDetailPage.tsx` (route component, default export)
  - `EventHeader.tsx`
  - `EventMeta.tsx`
  - `EventTabs.tsx`
  - `BodyPanel.tsx` (toolbar plus viewer choice)
  - `DeliveriesPanel.tsx`
  - `ReplayDialog.tsx`
  - pure helpers `body.ts` (classification and filename), `delivery-timing.ts`, `replay-options.ts` and
    `polling.ts`, each with tests
- The JSON tokenizer goes in `src/lib/json-tokens.ts`, generic and reusable for P5 response excerpts.
- Presentational `JsonViewer` and `TextViewer` go in `src/components/common` (no data access, per the ui-atoms
  rule).
- Data hooks go in `src/api/hooks/use-event-detail.ts`: `useEventDetail`, `useReplayEvent`,
  `useDownloadEventBody` and `useLinkedDestinations`.
- The router's `events/:id` route lazy-loads `EventDetailPage`, and `EventDetailScreen` is removed from the
  placeholders.

**D2. Detail query and polling.**
- `useEventDetail(id)` is a `useQuery` with key `queryKeys.events.detail(id)` and these options:
  - `refetchInterval: (q) => shouldPoll(q.state.data, q.state.error, live) ? 2000 : false`
  - `refetchIntervalInBackground: false`
  - `retry`: the default, which already skips 4xx
- `shouldPoll` is true only if all of these hold:
  - Live is on
  - there is no 404 error
  - some delivery has status `pending`, `processing` or `retry_scheduled`
- It checks delivery statuses rather than `overall_status`, because a `failed` rollup can coexist with an open
  replay. The roadmap says "while the rollup is non-terminal", which would miss that case.
- The page calls `reportUpdated(dataUpdatedAt)`.
- No merge logic is needed: it is one resource. P3's `advanceLiveView` accumulation is irrelevant here.
- *Alternative:* poll the light `GET /deliveries?event_id=` and refetch the detail only on transitions. It saves
  bandwidth for big bodies but needs a client-side rollup and two sources of truth (Q2).

**D3. 404 wins over stale data.** TanStack keeps `data` after a failed refetch. The page checks
`isApiError(error) && error.status === 404` before rendering data, so an event swept mid-poll flips to
`NotFoundState`. Other refetch errors keep the data, and the global banner covers network loss. The invalid-UUID
check (a regex shared with P3's filter parser) runs before the query: `enabled: isUuid(id)`.

**D4. Body classification and parsing.**
- `classifyBody(event)` returns `empty | binary | json | text`, in the spec order.
- JSON parsing happens only while the Body tab is mounted. It goes through `useMemo` keyed on the `body` string:
  structural sharing keeps the same string reference across polls, so a poll doesn't re-parse.
- For bodies over 100 KiB, parsing is deferred with `useDeferredValue` / `startTransition`, and a body skeleton
  shows meanwhile.
- If the tokenizer throws, the view falls back to text with the "Not valid JSON" notice.
- *Alternative:* `JSON.parse`. Rejected because it rounds integers above 2^53, collapses duplicate keys and
  re-formats numbers (`1.0` becomes `1`), which misleads someone debugging "what exactly was sent" (Q4).

**D5. In-house tokenizer (`src/lib/json-tokens.ts`).**
- It is a small recursive-descent parser over the string and produces `JsonNode`:
  - `{ kind: "object", entries: [key, node][] }`
  - `{ kind: "array", items }`
  - `{ kind: "string", value }`
  - `{ kind: "number", raw }`
  - `{ kind: "boolean" | "null" }`
- It handles strict JSON escapes and throws `JsonSyntaxError` with an offset, with no partial results.
- Nesting is capped at 512 levels and throws beyond that, which prevents a stack overflow on hostile input.
- It is tested against valid and invalid samples and the §12 payload.

**D6. Viewers.**
- `JsonViewer` renders nodes recursively. Rendering rules:
  - **Rows:** each container is a row with a toggle `button` (lucide `ChevronRight`/`ChevronDown`, `aria-expanded`,
    label `Collapse <path>`).
  - **Initial depth:** a `collapseDepth` prop sets the initial expansion: `Infinity` by default, 2 for large bodies.
  - **Child limit:** a `childLimit` prop (default 200) caps how many children render, with a "Show N more" button.
  - **Expansion state:** kept in a `Set` of paths inside the viewer, so it resets when a new tree is passed.
- `TextViewer` renders `<pre>` lines with line numbers in `select-none` gutter cells and a `lineLimit` (default
  2,000) with "Show all N lines".
- Values are text children only, never `dangerouslySetInnerHTML`.
- The prototype's syntax colours become tokens (D9).
- *Alternative:* `@tanstack/react-virtual`. It is not approved, and progressive disclosure covers 1 MiB in practice
  (Q3).

**D7. Body toolbar.**
- **Raw:** a `Toggle` (installed), shown only for `json`. Its state lives in the page (`useState`), so it survives
  tab switches.
- **Copy:** reuses `CopyButton` semantics with the exact `body` string. It is hidden for `binary` and disabled for
  `empty`.
- **Download:**
  - `useDownloadEventBody(id)` is a mutation calling `request("GET", /api/v1/events/{id}/body, {parseAs:"blob"})`,
    then `URL.createObjectURL`, then a temporary `<a download>` click, then `revokeObjectURL` in a `finally`.
  - The filename comes from `downloadFilename(id, contentType)`: json, txt, xml, html or csv by MIME, else `bin`.
  - Errors use the global mutation toast (it has the request id). `onError` with status 404 also invalidates the
    detail query, so D3 shows the retention state.
- The toolbar sits in the tab bar's right side, as in the prototype, but only on the Body tab: the design shows it on
  every tab, but it is meaningless for headers.

**D8. Tabs in the URL.**
- shadcn `tabs` (CLI) is controlled by `useSearchParams().get("tab")`. Only `body`, `headers` and `query` are valid;
  anything else falls back to `body`.
- Changing tabs calls `setSearchParams(..., { replace: true })`, so Back returns to the Events list (with its
  filters) instead of walking through tabs.
- Tab panels mount lazily (Radix unmounts inactive content), which gives the lazy body parse of D4 for free.

**D9. Syntax tokens.**
- New tokens go in `globals.css`. Two are new hex values: `--wo-syntax-string` (`#7fd1a8`) and
  `--wo-syntax-boolean` (`#c792ea`).
- The others are aliases: key → link, number → its own token with the amber value, null → text-faint,
  punctuation → text-secondary, line number → text-fainter.
- They are exposed via `@theme inline` as `--color-syntax-*`.
- `number` has its own token, even though it matches retry, so that changing a status colour never recolours code.

**D10. Deliveries panel.**
- A `SectionCard` with rows, not a table, matching the prototype's two-line rows: destination, replay tag and badge
  on line 1; attempts, error code and timing on line 2.
- The destination's status comes from `useResourceIndex().destinations` and drives `deliveryDisplayStatus` and
  `hasCountdown`.
- `deliveryTiming(delivery, destination)` returns one of:
  - `{kind:"countdown", target, prefix}`
  - `{kind:"paused"}`
  - `{kind:"processing"}`
  - `{kind:"completed", at}`
  - `{kind:"none"}`
- Each row is a `<button>` that calls `onOpen(delivery.id)`. The page passes
  `(id) => navigate("/deliveries/" + id)`; P5 will pass a sheet opener instead (Q5).
- Rows are keyed by delivery id, so polling updates rows in place.

**D11. Replay dialog data.**
- On open, the dialog mounts `useProjectDestinations(project_id, { fresh: true })` and `useLinkedDestinations(endpoint_id)`.
  - `useProjectDestinations` shares `queryKeys.projects.destinations(id, {all:true})` with the index and uses
    `refetchOnMount: "always"`, so the refreshed statuses also fix the paused badges.
  - `useLinkedDestinations` uses a new key, `queryKeys.endpoints.destinations(id)`, and pages through `fetchAll`
    (exported from `use-resource-index.ts`).
- `buildReplayOptions(destinations, linkedIds)` sorts linked-first then by name and flags `selectable` (active).
- `preselect(options, event.deliveries)` picks, in order: the destination of the latest `dead_letter` if it is
  selectable, else the first selectable linked one, else none.
- Built with shadcn `dialog` and `radio-group` (CLI).

**D12. Replay mutation.** `useReplayEvent(eventId)` is a `useMutation` with `meta: { errorToast: false }`, so errors
render inline in the dialog.
- **Double-submit guard:** a `useRef` in-flight flag is set synchronously before `mutate`, because `isPending`
  updates only after a re-render. It is cleared on settle.
- **While pending:** the dialog's `onOpenChange` ignores close requests, and Cancel and submit are disabled.
- **Success:**
  - `setQueryData` appends the returned delivery to the cached detail, so the row appears at once
  - invalidate `events.detail(id)`, `events.lists()` and `deliveries.lists()`
  - toast "Replay queued to <name> · <short id>"
- **Errors**, branching on `ApiError.status`:
  - **409 and 422:** inline `Banner` (danger) with the detail or the field message for `destination_id`, plus a
    request id `CopyButton`. Refetch the project destinations, and drop the selection if it is no longer selectable.
  - **404:** close, `toastApiError`, invalidate the detail (which triggers D3).
  - **`NetworkError`:** warning banner "The replay may or may not have been created. Check the deliveries panel
    before retrying." Invalidate the detail.
  - **Other:** inline danger banner with the request id.

**D13. Tests.** Screen tests stub `fetch` with the existing `stubFetch` and the §12 detail sample.
- **Preload:** they import `./EventDetailPage` at the top so the lazy chunk is loaded before the first test (P3
  gotcha).
- **Clipboard and downloads:** they stub `navigator.clipboard`, `URL.createObjectURL` / `revokeObjectURL` and
  anchor `click`.
- **Polling:** tests use fake timers with `shouldAdvanceTime`.
- **Manual UI check without a key:** possible with Playwright `page.route` stubs (P3 gotcha). The final check runs
  against the real backend.

**D14. shadcn CLI hygiene.** `npx shadcn add tabs dialog radio-group` is known to emit `import { cn } from "cn"` and to
install a `cn` package. After adding:
- rewrite the imports to `@/lib/utils`
- run `npm uninstall cn`
- check that `package.json` gains no dependency besides what `radix-ui` already covers
- map any new CSS variables to existing tokens

## Risks / Trade-offs

- [Polling the full detail re-downloads up to ~1.4 MiB every 2 s while deliveries are open] → It only lasts while
  something is in flight (retries finish in ~90 s by default), it stops in hidden tabs, and parsing is memoised. Q2
  offers the lighter alternative if this proves heavy.
- [The paused derivation uses the index's destination status, which can be up to 5 min stale] → The Replay dialog
  refreshes the same cache entry (D11). P10's destination edits will invalidate it. Badges then correct themselves
  on the next render.
- [A network error after the request reached the server may leave an unknown replay] → An explicit warning plus a
  refetch, and no automatic retry (mutations have `retry: false`).
- [The in-house tokenizer has edge cases (surrogate pairs, deep nesting)] → Unit tests cover escapes, unicode,
  depth limits and invalid inputs. The Raw view always shows the original text.
- [Radix unmounting inactive tabs drops JsonViewer expansion state when switching tabs] → Accepted, since expansion
  is cheap to redo. Raw mode is kept in page state.
- [`deliveries` is unpaginated and grows with replays] → Rows are light. With hundreds of replays the panel is
  still fine without virtualisation.
- [The `/deliveries/:id` placeholder is a weak target for row clicks until P5] → It is temporary and isolated behind
  `onOpen` (Q5).

## Migration Plan

Frontend only:
- The `events/:id` route switches from the placeholder to `EventDetailPage`.
- `EventDetailScreen` is removed from `screens.tsx`.
- The router test expecting the Event placeholder is updated.

No data migration. Rollback is reverting the change.

## Open Questions

- **Q1 (RESOLVED: recommended default accepted). Live toggle and detail polling.**
  - *Recommended default:* the detail follows the Live toggle: no polling while it is off, and it reports
    "updated Ns ago". This gives one consistent "pause auto-refresh" control and needs the `app-shell` Live
    requirement change.
  - *Alternative:* the detail always polls while deliveries are open and ignores the toggle.
- **Q2 (RESOLVED: recommended default accepted). Polling source.**
  - *Recommended default:* refetch `GET /events/{id}` (one source of truth, server rollup).
  - *Alternative:* poll `GET /deliveries?event_id=<id>&limit=200` and refetch the detail only when a status
    changes. It costs less for big bodies but adds complexity.
- **Q3 (RESOLVED: recommended default accepted). Large-body strategy** (handoff decision 6 deferred virtualisation to P4).
  - *Recommended default:* no new dependency. Progressive disclosure: depth-2 auto-collapse above 100 KiB, 200
    children per container, 2,000 raw lines, each with "Show more", plus a deferred parse.
  - *Alternative:* add `@tanstack/react-virtual`, which needs approval.
- **Q4 (RESOLVED: recommended default accepted). JSON fidelity.**
  - *Recommended default:* the in-house tokenizer keeps the number text and duplicate keys.
  - *Alternative:* `JSON.parse` with a note to use Raw for exact values. Simpler, but it can show wrong numbers.
- **Q5 (RESOLVED: recommended default accepted). Delivery row click before P5.**
  - *Recommended default:* navigate to `/deliveries/:id` (a placeholder until P5), behind an `onOpen` callback that
    P5 replaces with the side sheet.
  - *Alternative:* render rows as non-interactive until P5.
- **Q6 (RESOLVED: recommended default accepted). Replay preselection.**
  - *Recommended default:* the destination of the latest dead-lettered delivery if it is active, else the first
    active linked destination, else none. This matches the prototype's preselected radio and the common "fix and
    replay" path.
  - *Alternative:* never preselect, which is safer for a non-idempotent action.
- **Q7 (RESOLVED: recommended default accepted). Download filename.**
  - *Recommended default:* `<event_id>.<ext>`, with the extension taken from the content type, falling back to
    `.bin` (handoff M7).
  - *Alternative:* always `<event_id>.bin`, the same as the server's (unreadable) header.
- **Q8 (RESOLVED: recommended default accepted). Polling when every open delivery is paused.**
  - *Recommended default:* keep 2 s. Paused deliveries only resume after someone re-enables the destination, but
    the index status may be stale, so polling is the only way to notice the change.
  - *Alternative:* slow down to 10 s.
- **Q9 (RESOLVED: recommended default accepted). JSON detection without a JSON content type.**
  - *Recommended default:* also try to parse when the body starts with `{` or `[`, falling back to text if it
    doesn't parse.
  - *Alternative:* trust the content type only.

### Source notes (no blocking mismatch)

- Roadmap P4 says "polling while the rollup is non-terminal". The EXPLORE §7 rollup rules show that `failed` can hide
  open replays, so D2 polls on delivery statuses.
- The prototype shows Raw, Copy and Download on every tab. The controls only apply to the body, so they show only on
  the Body tab.
- The prototype's JSON colours `#7fd1a8` and `#c792ea` (and amber numbers) are not tokens yet. D9 adds a syntax token
  group (`design-tokens` delta).
- The prototype's "linked" note in the Replay dialog is backed by `GET /endpoints/{id}/destinations`. No fake data.
- The prototype shows ids with prefixes (`evt_8f3a2c1d`). We show 8-character UUIDs (M4).
- The brief asks for "syntax-highlighted JSON", while the UI rule says "colour means status". The syntax tokens are a
  separate group and never reuse status tokens directly.
- The Download filename can't come from `Content-Disposition` (G20 / M7), so it is built on the client (Q7).
- Replay to a destination that isn't linked is valid (EXPLORE §5.15), so every active project destination is
  selectable, not only linked ones.
