## ADDED Requirements

### Requirement: JsonViewer
`JsonViewer` SHALL be a presentational component that renders a pre-parsed JSON node tree (from the in-house
tokenizer) in monospace. It SHALL NOT take raw text and SHALL NOT parse.
- **Colours:** syntax tokens for keys, strings, numbers, booleans, null and punctuation.
- **Toggles:** each object and array SHALL have a toggle button with an accessible label (for example "Collapse
  data") and `aria-expanded`. Collapsed containers SHALL show `{ N keys }` or `[ N items ]`.
- **Props:** it SHALL accept an initial collapse depth and a per-container child limit; a container over the limit
  SHALL render a "Show N more" control.
- **Long values:** long strings SHALL wrap without horizontal page overflow.

#### Scenario: Collapse and expand
- **WHEN** the user activates the toggle of an expanded object with 3 keys, then activates it again
- **THEN** it first shows `{ 3 keys }` with `aria-expanded="false"`, then its children again with `aria-expanded="true"`

#### Scenario: Initial depth
- **WHEN** `JsonViewer` renders with `collapseDepth={2}` a tree nested 4 levels deep
- **THEN** containers at level 3 and below start collapsed

### Requirement: TextViewer
`TextViewer` SHALL render a text string verbatim in a monospace block with line numbers in the fainter text token.
- **Line numbers:** they SHALL be excluded from text selection and copy.
- **Overflow:** a bounded height with its own scroll.
- **Line limit:** it SHALL take a line limit. Beyond the limit it SHALL render a "Show all N lines" control that
  reveals the rest.
- **Whitespace:** it SHALL preserve whitespace and wrap long lines.

#### Scenario: Line limit
- **WHEN** `TextViewer` renders 5 lines with a limit of 3
- **THEN** lines 1–3 are shown with "Show all 5 lines", and activating it shows lines 4 and 5

#### Scenario: Verbatim text
- **WHEN** `TextViewer` renders `{"a":1}` (single line, no spaces)
- **THEN** exactly `{"a":1}` is shown on line 1, without re-formatting
