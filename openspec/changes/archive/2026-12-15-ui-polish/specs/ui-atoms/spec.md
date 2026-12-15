## MODIFIED Requirements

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

## ADDED Requirements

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
