## MODIFIED Requirements

### Requirement: Project token set in CSS variables
`src/styles/globals.css` SHALL define a single dark-only `:root` token set with the Webhook Observatory values from
`docs/DESIGN_HANDOFF.md` §1, prefixed `--wo-`: surfaces (bg, surface, surface-raised, surface-hover, surface-nav,
surface-selected), borders (border, border-subtle, border-control, border-strong, border-field), text levels (text,
text-secondary, text-muted, text-faint, text-fainter), accent, link and link-hover, status tones (succeeded, dead,
retry, processing, pending, paused, neutral), banner sets (danger, warning, paused, info; each bg, border, fg) and
the replay tag (border, fg). `border-field` SHALL be the border of text fields, selects, checkboxes and radios. These SHALL be
the only hex colour values in the repository's source.

#### Scenario: Status tokens match the handoff
- **WHEN** the token file is inspected
- **THEN** `--wo-status-succeeded` is `#3fb97f`, `--wo-status-dead` is `#f0525e`, `--wo-status-retry` is `#e5a43b`, `--wo-status-processing` is `#4aa3ff`, `--wo-status-pending` is `#8b929c`, `--wo-status-paused` is `#a78bfa` and `--wo-status-neutral` is `#868c95`

#### Scenario: Values changed for contrast
- **WHEN** the token file and `docs/DESIGN_HANDOFF.md` §1 are inspected
- **THEN** in both, the faint text is `#7c828b`, the neutral status is `#868c95` and the field border is `#5f656e`

#### Scenario: Dark only
- **WHEN** the token file is inspected
- **THEN** there is exactly one colour token set, `color-scheme` is `dark`, and no light-theme or `.dark`-scoped variable set exists

#### Scenario: No hex colours outside the token layer
- **WHEN** `npm run test` runs
- **THEN** a guard test scanning `src/**/*.{ts,tsx}` (excluding the generated `src/api/schema.ts`) finds no hex colour literal, and fails naming the file if one is added

### Requirement: Motion respects reduced-motion
The pulse animations (`wo-pulse` 1.2 s for processing/in-progress glyphs, 1.6 s variant for live dots) SHALL only
run when the user has not requested reduced motion.

Under `prefers-reduced-motion: reduce`, no other animation or transition SHALL be perceptible: dialogs, menus, popovers, selects,
tooltips and sheets SHALL appear and disappear at once, and skeletons SHALL be static. This SHALL come from one global rule, so a
new component doesn't need its own.

#### Scenario: Reduced motion
- **WHEN** the user agent reports `prefers-reduced-motion: reduce`
- **THEN** pulsing status glyphs render static at full opacity

#### Scenario: Dialog with reduced motion
- **WHEN** the user agent reports `prefers-reduced-motion: reduce` and the user opens and closes a dialog
- **THEN** it appears and disappears without zoom or fade, and it is no longer in the page after closing

### Requirement: JSON syntax tokens
The token set SHALL include a JSON syntax group, exposed as Tailwind colours (for example `text-syntax-string`):
- `--wo-syntax-key`, an alias of the link token
- `--wo-syntax-string`, the prototype's green `#7fd1a8`
- `--wo-syntax-number`, the prototype's amber, defined as its own token even when it shares the retry hue
- `--wo-syntax-boolean`, the prototype's violet `#c792ea`
- `--wo-syntax-null`, an alias of the faint text token
- `--wo-syntax-punctuation`, an alias of the secondary text token
- `--wo-syntax-line-number`, an alias of the faint text token

New hex values SHALL appear only in the token layer. Components SHALL use the syntax tokens, never status tokens, for
code colouring.

#### Scenario: Syntax tokens defined
- **WHEN** the token file is inspected
- **THEN** `--wo-syntax-string` is `#7fd1a8`, `--wo-syntax-boolean` is `#c792ea`, and `--wo-syntax-key` references the link token

#### Scenario: Guard still passes
- **WHEN** `npm run test` runs after the syntax tokens are added
- **THEN** the no-hex guard finds no hex literal in `src/**/*.{ts,tsx}`

## ADDED Requirements

### Requirement: Contrast on dark surfaces
Text SHALL have a contrast of at least 4.5:1 with what is behind it, and the focus ring and the border of a field at least 3:1.
Disabled controls and decorative separators are exempt.

`npm run test` SHALL check it from the values in the token file, on the surfaces where each pair is used (background, surface,
raised surface, hovered row), for:
- the text levels except `fainter`, links, and the JSON syntax tokens
- every status tone on its badge tint, and the strong badge
- the primary button, and the destructive button with and without the pointer over it
- the banners
- the focus ring and the field border, at 3:1

#### Scenario: Tokens pass
- **WHEN** `npm run test` runs
- **THEN** the contrast test passes for every listed pair

#### Scenario: Token made darker
- **WHEN** `--wo-text-faint` is set back to `#6b7078`
- **THEN** the contrast test fails, naming the pair and its ratio
