# ui-atoms Specification

## Purpose
TBD - created by archiving change design-foundations. Update Purpose after archive.
## Requirements
### Requirement: Presentational atoms only
Components in `src/components/common` SHALL be presentational: they SHALL NOT fetch data or call the API, their
props SHALL be primitives or generated schema types, they SHALL accept a `className`, and they SHALL style only
through Tailwind utilities backed by tokens (no inline colour values).

#### Scenario: No data access
- **WHEN** the files in `src/components/common` are inspected
- **THEN** none imports TanStack Query hooks, `fetch`, or modules from a future `src/api/client`

### Requirement: StatusBadge is the only status renderer
`StatusBadge` SHALL take `kind` and `value` and render the icon and label from `getStatusMeta`, coloured text on a
tinted background with a tinted border of the tone (stronger tint for `strong`), with a pulsing icon for `pulse`
values. On the stronger tint, the text and the icon SHALL use the danger banner's text token, so that they can be read. The icon
SHALL be hidden from assistive technology; the label SHALL be visible text.

#### Scenario: Known status
- **WHEN** `<StatusBadge kind="delivery" value="dead_letter" />` renders
- **THEN** the text "Dead letter" is shown on the strong tint of the dead tone, in the danger banner's text colour

#### Scenario: Derived paused
- **WHEN** `<StatusBadge kind="delivery" value="paused" />` renders
- **THEN** the text "Paused — destination disabled" is shown with the paused tone

#### Scenario: Unknown status
- **WHEN** `<StatusBadge kind="attempt" value="weird_state" />` renders
- **THEN** the raw text "weird_state" is shown in the muted fallback style without errors

#### Scenario: Live status pulses
- **WHEN** a `processing` or `in_progress` badge renders and reduced motion is not requested
- **THEN** its icon has the pulse animation

### Requirement: IdChip
`IdChip` SHALL show the first 8 characters of an id in monospace, the full id in a tooltip, and (unless
`copyable={false}`) a keyboard-reachable copy button labelled for assistive technology that writes the full id to
the clipboard and briefly confirms with a check icon and a polite "Copied" announcement.

#### Scenario: Copy full id
- **WHEN** the user activates the copy button of `<IdChip id="1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31" />`
- **THEN** the visible text is `1c8f4b2e` and the clipboard contains the full id

### Requirement: Timestamp and Countdown
`Timestamp` SHALL render a `<time>` element whose `dateTime` is the ISO value, showing `formatRelative` text that
refreshes about every 15 s and a tooltip with `formatUtc` reachable by hover and keyboard focus; `null` renders `—`.
With `display="clock"` it SHALL show `formatUtcTime` in monospace instead of the relative text, with the same tooltip.
`Countdown` SHALL render `formatCountdown` for a target time, refreshing every second, with an optional prefix
(e.g. "retry in"), `role="timer"` and no per-second live announcement, also when it is inside a live region such as a
`Banner`. Both SHALL share one timer per refresh interval across all mounted instances.

#### Scenario: Relative with UTC tooltip
- **WHEN** a `Timestamp` for a time 2 minutes ago is focused
- **THEN** it shows `2m ago` and a tooltip shows the absolute UTC time

#### Scenario: Clock display
- **WHEN** a `Timestamp` with `display="clock"` renders `2026-12-10T14:10:00.500000Z` and is focused
- **THEN** it shows `14:10:00.500` and the tooltip shows `2026-12-10 14:10:00 UTC`

#### Scenario: Countdown reaches zero
- **WHEN** a `Countdown` with prefix "retry in" targets 2 s ahead and 3 s pass
- **THEN** it first shows `retry in 2s` and then `due`

#### Scenario: Countdown inside a banner
- **WHEN** a `Countdown` renders inside a `Banner` with role `status`
- **THEN** the countdown element has `aria-live="off"`

#### Scenario: Shared timer
- **WHEN** many `Countdown` instances are mounted
- **THEN** a single 1 s interval drives them, and it is cleared when the last one unmounts

### Requirement: Inline technical atoms
The following atoms SHALL render in monospace:
- `HttpStatus`: the code coloured by class (2xx succeeded, 4xx retry, 5xx dead, 1xx/3xx secondary text) and `—`
  muted for `null`.
- `ErrorCodeChip`: any `error_code` string (known or unknown) as a chip on the selected surface with the strong
  border and small radius.
- `RedactedValue` (with `isRedacted(value)`): `[REDACTED]` shown faint and italic, never hidden.
- `ReplayTag`: small uppercase "replay" with the replay outline colours.

#### Scenario: HTTP status colours
- **WHEN** `HttpStatus` renders 200, 429, 503 and `null`
- **THEN** they use the succeeded, retry and dead tones and a muted `—` respectively

#### Scenario: Unknown error code
- **WHEN** `ErrorCodeChip` renders `quantum_flux`
- **THEN** the raw string is shown in the chip

### Requirement: Event delivery summary atoms
`DeliveryRatio` SHALL take a `DeliverySummary` and render `<succeeded>/<total>` in monospace. `RecoveredMarker`
SHALL take a `DeliverySummary` and render a succeeded-toned check with "replayed OK" only when `isRecovered` is
true, otherwise nothing.

#### Scenario: Recovered failed event
- **WHEN** both render the §12 sample summary (`failed`, dead_letter 1, succeeded 1, total 2)
- **THEN** the ratio shows `1/2` and the marker shows "replayed OK"

#### Scenario: Failed without recovery
- **WHEN** `RecoveredMarker` renders a `failed` summary with succeeded 0
- **THEN** nothing is rendered

### Requirement: KeyValueTable
`KeyValueTable` SHALL render `Record<string, string | string[]>` entries (headers and query params) as a two-column
monospace table, one row per value for array values, keys in the link colour, long values wrapping, `[REDACTED]`
values through `RedactedValue`, and an empty label when there are no entries.

#### Scenario: Multi-value query param
- **WHEN** entries are `{ "tag": ["a", "b"], "access_token": ["[REDACTED]"] }`
- **THEN** two `tag` rows show `a` and `b`, and the `access_token` row shows the styled redacted marker

#### Scenario: Empty entries
- **WHEN** entries is `{}`
- **THEN** the empty label is shown (default "None")

### Requirement: State components
The project SHALL provide `EmptyState` (icon, title, description, action), `ErrorState` (title, detail, copyable
request id, retry action) and `NotFoundState` (resource name, optional id, action) for every data view. `NotFoundState`
SHALL explain that the item may have been removed by retention (data older than 7 days by default is deleted).
Skeleton helpers (`SkeletonLines`, `SkeletonTable`, `SkeletonCard`) SHALL be built on the shadcn `Skeleton` and be
hidden from assistive technology with a single accessible "Loading" label.

#### Scenario: Error with request id
- **WHEN** `ErrorState` renders with `requestId="req-123"` and an `onRetry` handler
- **THEN** the request id is shown in monospace with a copy button, and activating "Retry" calls the handler

#### Scenario: Retention 404
- **WHEN** `<NotFoundState resource="event" id="…" />` renders
- **THEN** it states the event was not found and may have been removed by retention

### Requirement: Banner
`Banner` SHALL support `danger`, `warning`, `paused` and `info` variants using the banner tokens, with an optional
title, body, icon and action, `role="alert"` for `danger` and `role="status"` for the others.

#### Scenario: Danger banner role
- **WHEN** a `danger` banner renders
- **THEN** it is exposed with role `alert`

### Requirement: Layout atoms
`SectionCard` SHALL render a bordered card with a raised header (title, optional actions) and body. `MetaGrid`
SHALL render label/value pairs in a grid separated by 1 px token-coloured gaps, labels in the uppercase label
style. `SegmentedControl` SHALL be a single-select group built on the shadcn toggle group with an accessible name,
arrow-key navigation, the selected option on the selected surface, and SHALL NOT allow deselecting to an empty
value. An option MAY be disabled: it SHALL stay visible, SHALL NOT be selectable or reachable with the arrow keys, and
its reason SHALL be available to pointer users and as the group's accessible description.

#### Scenario: Segmented selection
- **WHEN** the user moves to "7d" with the arrow keys and activates it in a `1h / 24h / 7d` control
- **THEN** `onValueChange("7d")` is called

#### Scenario: No empty value
- **WHEN** the user activates the already selected option
- **THEN** `onValueChange` is not called with an empty value

#### Scenario: Disabled option
- **WHEN** an `Hour / Day` control has Day disabled with a reason and the user clicks Day
- **THEN** `onValueChange` is not called, and the group's accessible description has the reason

### Requirement: Dev-only Foundations page
A `/_foundations` route SHALL exist only in development builds and show token swatches, every status badge for
every kind, and the inline atoms, mirroring the prototype's Foundations page. It SHALL be lazily loaded and absent
from the production bundle.

#### Scenario: Development
- **WHEN** `npm run dev` is running and the user opens `/_foundations`
- **THEN** the page lists all status badges and inline atoms

#### Scenario: Production
- **WHEN** `npm run build` completes
- **THEN** the router has no `/_foundations` route and no `dist/` file contains the Foundations page code

### Requirement: JsonViewer
`JsonViewer` SHALL be a presentational component that renders a pre-parsed JSON node tree (from the in-house
tokenizer) in monospace. It SHALL NOT take raw text and SHALL NOT parse.
- **Colours:** syntax tokens for keys, strings, numbers, booleans, null and punctuation.
- **Toggles:** each object and array SHALL have a toggle button with an accessible label (for example "Collapse
  data") and `aria-expanded`. Collapsed containers SHALL show `{ N keys }` or `[ N items ]`.
- **Props:** it SHALL accept an initial collapse depth and a per-container child limit; a container over the limit
  SHALL render a control that shows at most 1,000 more children each time. It SHALL read "Show 1000 more (N left)", or "Show N
  more" when the rest fits in one step.
- **Long values:** long strings SHALL wrap without horizontal page overflow.

#### Scenario: Collapse and expand
- **WHEN** the user activates the toggle of an expanded object with 3 keys, then activates it again
- **THEN** it first shows `{ 3 keys }` with `aria-expanded="false"`, then its children again with `aria-expanded="true"`

#### Scenario: Initial depth
- **WHEN** `JsonViewer` renders with `collapseDepth={2}` a tree nested 4 levels deep
- **THEN** containers at level 3 and below start collapsed

#### Scenario: Reveal in steps
- **WHEN** an array of 1,500 items renders with a limit of 200 and the user activates the control twice
- **THEN** 200, then 1,200, then 1,500 items are shown. The control reads "Show 1000 more (1300 left)", then "Show 300 more", and then
  it is gone

### Requirement: TextViewer
`TextViewer` SHALL render a text string verbatim in a monospace block with line numbers in the line-number syntax token.
- **Line numbers:** they SHALL be excluded from text selection and copy.
- **Overflow:** a bounded height with its own scroll.
- **Line limit:** it SHALL take a line limit. Beyond the limit it SHALL render a control that shows at most 5,000
  more lines each time. It SHALL read "Show 5000 more lines (N left)", or "Show all N lines" when the rest fits in one step.
- **Whitespace:** it SHALL preserve whitespace and wrap long lines.

#### Scenario: Line limit
- **WHEN** `TextViewer` renders 5 lines with a limit of 3
- **THEN** lines 1–3 are shown with "Show all 5 lines", and activating it shows lines 4 and 5

#### Scenario: Verbatim text
- **WHEN** `TextViewer` renders `{"a":1}` (single line, no spaces)
- **THEN** exactly `{"a":1}` is shown on line 1, without re-formatting

#### Scenario: Reveal in steps
- **WHEN** `TextViewer` renders 10,000 lines with a limit of 2,000 and the user activates "Show 5000 more lines (8000 left)"
- **THEN** 7,000 lines are shown, and the control reads "Show all 10000 lines"

### Requirement: FilterChip and FilterBar
`FilterChip` SHALL render an active filter as a pill `<label>: <value>` (value emphasised, monospace when the value is
technical such as an id or timestamp) with a remove button whose accessible name is "Remove <label> filter".
`FilterBar` SHALL lay out, in one wrapping row: a leading slot (e.g. the "+ Filter" trigger and presets), the chips,
and a "Clear all" button shown only when at least one chip is present. Both SHALL be presentational (callbacks via
props, no URL or data access).

#### Scenario: Remove a chip
- **WHEN** the user activates the remove button of the chip `status: failed`
- **THEN** the chip's `onRemove` callback is called once

#### Scenario: Clear all visibility
- **WHEN** `FilterBar` renders with no chips
- **THEN** no "Clear all" control is rendered

### Requirement: LoadMore
`LoadMore` SHALL render a centred footer button "Load more" when `hasMore` is true, a disabled "Loading…" state with
`aria-busy` while `loading`, an inline error message with a "Retry" action when `error` is set (keeping the content
above untouched), and nothing (or an optional "End of list" note) when `hasMore` is false. It SHALL never show totals
or page numbers.

#### Scenario: Loading next page
- **WHEN** `LoadMore` renders with `hasMore` and `loading`
- **THEN** the button is disabled, labelled "Loading…", and has `aria-busy="true"`

#### Scenario: Next page failed
- **WHEN** `LoadMore` renders with `error` set
- **THEN** an error message and a "Retry" button are shown, and activating "Retry" calls `onLoadMore`

### Requirement: ConfirmDialog
`ConfirmDialog` SHALL be a presentational, controlled confirmation built on the shadcn `AlertDialog`. It SHALL take a
title, a description, optional extra content (for example an inline error), the labels of both buttons, a `pending`
flag, a flag that disables only the confirm button, and callbacks for confirm and open change.
- Activating confirm SHALL call the callback and SHALL NOT close the dialog; the caller closes it.
- The dismiss button SHALL have the initial focus.
- While `pending`, both buttons SHALL be disabled and the dialog SHALL NOT be dismissible.
- Clicking outside SHALL NOT close it.
- The caller SHALL be able to choose the element that receives focus after closing.

#### Scenario: Confirm keeps the dialog open
- **WHEN** the user activates the confirm button
- **THEN** the confirm callback is called once and the dialog stays open until the caller closes it

#### Scenario: Pending
- **WHEN** the dialog renders with `pending` and the user presses Escape
- **THEN** the open-change callback is not called and both buttons are disabled

### Requirement: One focus ring
Every focusable control SHALL show the same ring when it is focused with the keyboard: 2 px in the accent colour at full strength,
or an outline in that colour for plain links. No variant SHALL have its own ring colour. Controls filled with the accent colour
(the primary button, and a checkbox, radio or switch that is on) SHALL have a gap between the fill and the ring. A field with an
error SHALL keep its error border and show the same ring.

#### Scenario: Primary button
- **WHEN** the user moves the focus to a primary button with the keyboard
- **THEN** an accent ring is shown around it, separated by a gap

#### Scenario: Destructive button
- **WHEN** the confirm button of a destructive dialog gets the focus with the keyboard
- **THEN** it has the same accent ring as the other buttons

