## Why

The Events list (P3) answers "did it arrive?", but every row still opens a placeholder. Debugging needs the next
step, "what exactly was sent and where did it go?", and recovery needs **Replay**, the only way to retry a
dead-lettered event. The event detail screen is the hub of the debug-and-recover flow (roadmap phase P4) and it
introduces the body viewer and replay dialog that P5 (delivery detail) and P6 (deliveries list) reuse.

## What Changes

- **Event detail screen** at `/events/:id` replaces the placeholder:
  - Header: short id with copy, rollup `StatusBadge` plus `RecoveredMarker`, and a primary **Replay** action.
  - Meta grid: endpoint → project (resolved names, short-id fallback), received, method, content type, size,
    source IP and external id.
  - Data from `GET /api/v1/events/{id}`. The id is checked as a UUID before any request.
- **Body / Headers / Query tabs.** The active tab is kept in the URL.
  - **Body:**
    - JSON shown as a collapsible tree with token-based syntax colours, plus a **Raw** toggle.
    - Plain text shown as is.
    - Binary bodies (`body_base64`) show a "Binary content (N bytes)" placeholder.
    - Empty bodies (`body: ""`) have their own state.
    - **Copy** copies the text.
    - **Download** fetches `GET /events/{id}/body` as a blob with the auth header. The filename is built on the
      client.
    - Bodies up to 1 MiB are parsed only when the tab is shown and rendered progressively ("Show more"), with no
      virtualisation dependency.
  - **Headers** and **Query** use the existing `KeyValueTable`, with `[REDACTED]` values styled, not hidden.
- **Deliveries panel**, oldest first, one row per delivery:
  - destination name, replay tag and status badge (shows the derived **paused**)
  - attempts `n / max` and the last error code
  - a countdown (only when `hasCountdown`), "in progress", "paused", or the completion time
  - an empty state when the event has no deliveries
  - Each row opens the delivery. Until P5 ships the side sheet, that means the `/deliveries/:id` route.
- **Replay dialog:**
  - Lists the project's destinations, refreshed when the dialog opens. Linked destinations (from
    `GET /endpoints/{id}/destinations`) come first. Disabled destinations are shown but can't be selected.
  - It explains that every replay creates a new delivery.
  - Submit is locked while the request is in flight, so a double click sends only one `POST`.
  - On success: a toast, and the event and event lists refetch.
  - 409 and 422 errors show inline with the server `detail` and request id, then the destination list refreshes.
  - A 404 switches the page to the retention state.
  - A network error warns that the replay may or may not have been created.
- **Polling:**
  - The detail refetches about every 2 s while **any delivery is open** (`pending`, `processing`,
    `retry_scheduled`) and stops once all are terminal. A `failed` rollup can still have an open replay, so the
    rollup isn't the signal.
  - Polling follows the shell's Live toggle and reports "updated Ns ago".
- **States:** skeleton loading, a retention-aware 404 (also when the event disappears mid-poll), an invalid-id
  state, an error state with request id and Retry, and failed polls that keep the data on screen.
- **Shared pieces:**
  - presentational `JsonViewer` and `TextViewer` atoms
  - a pure JSON tokenizer that keeps the original number text (large integers and decimals are shown exactly as
    received)
  - syntax-colour tokens
  - shadcn `tabs`, `dialog` and `radio-group` primitives, added via the CLI

Non-goals:
- the delivery side sheet, attempt timeline and Cancel (P5)
- editing destinations from the dialog
- bulk or "retry now" actions (G14)
- linking a replay to the delivery it repeats (G14)
- searching inside bodies (G10)
- SSE (G12)
- any new npm dependency

## Capabilities

### New Capabilities
- `event-detail`: the `/events/:id` screen:
  - id validation and data loading
  - header, meta grid, and the Headers and Query tabs
  - tab state in the URL
  - deliveries panel (paused derivation, timing column, row navigation)
  - polling rules
  - loading, error, invalid-id and retention 404 states
- `event-body-viewer`: how the event body is shown:
  - classification (JSON, text, binary, empty)
  - JSON tree and raw views, with exact number text
  - progressive rendering of large bodies
  - Copy, and Download through fetch + blob with a client-side filename
- `event-replay`: the Replay dialog:
  - fresh project destinations with linked ones first and disabled ones unselectable
  - preselection
  - one request at a time while submitting
  - success refresh and error handling (409, 422, 404, network, 5xx)

### Modified Capabilities
- `ui-atoms`: adds the presentational `JsonViewer` (collapsible tree) and `TextViewer` (raw text with line numbers
  and progressive rendering).
- `design-tokens`: adds the JSON syntax token set (key, string, number, boolean, null, punctuation, line number).
- `name-resolution`: adds a fresh per-project destinations lookup that shares the index cache, so refreshing it for
  the Replay dialog also updates names and statuses elsewhere.
- `app-shell`: the Live mode context is no longer for lists only. Detail views can follow the toggle and report
  their last update.

## Impact

- New:
  - `src/features/events/detail/`: page, header, meta, tabs, body viewer wiring, deliveries panel, replay dialog,
    and pure helpers with tests
  - `src/api/hooks/use-event-detail.ts`: detail query, replay mutation, body download and linked destinations
  - `src/lib/json-tokens.ts` with tests
  - `src/components/common/{JsonViewer,TextViewer}.tsx`
  - `src/components/ui/{tabs,dialog,radio-group}.tsx` (shadcn CLI)
- Changed:
  - `src/api/query-keys.ts`: endpoint linked-destinations key
  - `src/api/hooks/use-resource-index.ts`: fresh project destinations
  - `src/routes/router.tsx` and `src/features/placeholder/screens.tsx`: the event detail screen is no longer a
    placeholder
  - `src/styles/globals.css`: syntax tokens
  - `src/test/fixtures.ts`: the §12 event detail and delivery samples
  - the dev-only Foundations page
- API calls:
  - `GET /api/v1/events/{id}`
  - `GET /api/v1/events/{id}/body`
  - `POST /api/v1/events/{id}/replay`
  - `GET /api/v1/projects/{id}/destinations`
  - `GET /api/v1/endpoints/{id}/destinations`
  - No backend changes.
- Dependencies: none new. The shadcn primitives use the installed `radix-ui`.
