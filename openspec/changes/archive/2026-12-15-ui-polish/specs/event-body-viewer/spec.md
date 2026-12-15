## MODIFIED Requirements

### Requirement: Large bodies render progressively
Parsing and rendering SHALL happen only while the Body tab is active, and not again for an unchanged body across
polls (memoised on the body string).
- **Large body:** when `body_size` exceeds 100 KiB, JSON nodes deeper than level 2 SHALL start collapsed.
- **Big containers:** any object or array with more than 200 children SHALL render its first 200 children and a
  control that shows at most 1,000 more each time.
- **Long text:** the `TextViewer` SHALL render the first 2,000 lines and a control that shows at most 5,000
  more each time.
- **Whole body:** Copy and Download SHALL give the whole body, whatever is rendered.
- **Parsing state:** while a large body is being parsed, a body skeleton SHALL be shown, so a 1 MiB body never blocks
  the first paint of the page.

No virtualisation library SHALL be added.

#### Scenario: Big array
- **WHEN** a JSON array with 1,500 items is shown
- **THEN** the first 200 items render with "Show 1000 more (1300 left)", and activating it renders 1,000 more

#### Scenario: Long raw text
- **WHEN** a text body has 10,000 lines
- **THEN** 2,000 lines render with "Show 5000 more lines (8000 left)"
