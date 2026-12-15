# event-body-viewer Specification

## Purpose
TBD - created by archiving change event-detail. Update Purpose after archive.
## Requirements
### Requirement: Body classification
A pure helper SHALL classify the event body into exactly one kind. The checks SHALL be applied in this order:
1. `empty` when `body === ""`.
2. `binary` when `body` is null and `body_base64` is non-null.
3. `json` when `body` is non-empty and either the content type is JSON (`application/json` or any `*/*+json`,
   parameters ignored, case-insensitive) or the first non-whitespace character is `{` or `[`.
4. `text` for any other non-empty `body`.

A body that should be JSON but does not parse SHALL be shown as `text`, with a notice "Not valid JSON, shown as
text".

#### Scenario: JSON by content type
- **WHEN** the §12 detail (content type `application/json`, object body) is classified
- **THEN** the kind is `json`

#### Scenario: Binary
- **WHEN** `body` is null and `body_base64` is `"iVBORw=="`
- **THEN** the kind is `binary`

#### Scenario: Empty
- **WHEN** `body` is `""` (body size 0)
- **THEN** the kind is `empty`

#### Scenario: Broken JSON
- **WHEN** the content type is `application/json` and `body` is `{"a":`
- **THEN** the body is rendered as text with the "Not valid JSON" notice

### Requirement: Faithful JSON tokenization
JSON bodies SHALL be parsed by an in-house pure tokenizer/parser that produces a tree of nodes. The tree SHALL keep:
- object key order, and duplicate keys as separate entries
- the original source text of every number (for example `12345678901234567890` and `3125.375` are shown exactly as
  received, not as rounded JavaScript numbers)
- string values with JSON escapes decoded for display

The tokenizer SHALL reject invalid JSON with an error (no partial tree) and SHALL NOT use `eval`.

#### Scenario: Large integer
- **WHEN** the body is `{"id":12345678901234567890}`
- **THEN** the tree shows the number `12345678901234567890` unchanged

#### Scenario: Duplicate keys
- **WHEN** the body is `{"a":1,"a":2}`
- **THEN** the tree shows two `a` entries with values `1` and `2`, in that order

### Requirement: JSON tree view
The default view of a `json` body SHALL be a `JsonViewer` tree with:
- keys in the syntax key token
- strings, numbers, booleans and null in their syntax tokens
- collapsible objects and arrays, each with a toggle button that has an accessible label and `aria-expanded`
- a collapsed summary (`{ N keys }` or `[ N items ]`)

Everything SHALL start expanded, except as limited by the large-body rules.

#### Scenario: Collapse an object
- **WHEN** the user activates the toggle of `data.order.customer`
- **THEN** its children are hidden, a `{ 4 keys }` summary is shown and the toggle has `aria-expanded="false"`

### Requirement: Raw toggle
A **Raw** toggle button (`aria-pressed`) SHALL switch a `json` body between the tree and the exact `body` string in a
`TextViewer` with line numbers. The Raw view SHALL show the bytes as received, not re-formatted. For `text` bodies the
`TextViewer` is the only view, and the Raw toggle SHALL be hidden. The Raw choice SHALL persist while the user
switches tabs within the same event.

#### Scenario: Raw JSON
- **WHEN** the user turns on Raw for the §12 body
- **THEN** the single-line original string is shown verbatim and the toggle has `aria-pressed="true"`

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

### Requirement: Binary and empty placeholders
- A `binary` body SHALL show a placeholder "Binary content (N bytes)", with N from `body_size` formatted by
  `formatBytes`, the content type when known, and a Download action. It SHALL NOT decode or render the base64 text.
- An `empty` body SHALL show an empty state "Empty body (0 bytes)". For an empty body, Copy and Download SHALL be
  disabled.

#### Scenario: Binary placeholder
- **WHEN** a 4-byte `application/octet-stream` binary body is shown
- **THEN** "Binary content (4 B)" and a Download button are shown, and Copy is not offered

#### Scenario: Empty body
- **WHEN** the body is `""`
- **THEN** "Empty body (0 bytes)" is shown and Copy and Download are disabled

### Requirement: Copy body
For `json` and `text` bodies, **Copy** SHALL write the exact `body` string to the clipboard, whichever view is
active, and confirm briefly with a check icon and a polite "Copied" announcement. Copy SHALL NOT be offered for
`binary` bodies.

#### Scenario: Copy from tree view
- **WHEN** the tree view is active and the user activates Copy
- **THEN** the clipboard contains the original single-line body string

### Requirement: Download body through an authenticated fetch
**Download** SHALL request `GET /api/v1/events/{id}/body` through the API client in blob mode (with the
`Authorization` header), create an object URL, trigger a download with a client-built filename, and revoke the object
URL afterwards.
- **Filename:** the filename SHALL be `<event id>.<ext>`, with `ext` chosen from the content type: `json` for JSON
  types, `txt` for `text/plain`, `xml` for XML types, `html` for `text/html`, `csv` for `text/csv`, and `bin`
  otherwise. `Content-Disposition` can't be read by the page (G20).
- **In flight:** while the download is in flight the button SHALL be disabled and show a busy state.
- **Errors:** a failure SHALL show the standard error toast with the request id. A 404 SHALL also switch the screen
  to the retention not-found state.

#### Scenario: Download JSON
- **WHEN** the user activates Download on event `a80f3c21…` (content type `application/json`)
- **THEN** one authenticated `GET /api/v1/events/a80f3c21…/body` is sent, and a file `a80f3c21-7e4b-4d96-a1c8-5f2b9e0d7a63.json` is saved from the returned blob

#### Scenario: Unknown content type
- **WHEN** the content type is null or `application/octet-stream`
- **THEN** the filename ends in `.bin`

#### Scenario: Download fails
- **WHEN** the body request returns 500 with a request id
- **THEN** an error toast shows the detail and the copyable request id, and the button is enabled again

