## ADDED Requirements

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
