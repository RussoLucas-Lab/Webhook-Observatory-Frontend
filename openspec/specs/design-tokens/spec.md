# design-tokens Specification

## Purpose
TBD - created by archiving change design-foundations. Update Purpose after archive.
## Requirements
### Requirement: Project token set in CSS variables
`src/styles/globals.css` SHALL define a single dark-only `:root` token set with the Webhook Observatory values from
`docs/DESIGN_HANDOFF.md` §1, prefixed `--wo-`: surfaces (bg, surface, surface-raised, surface-hover, surface-nav,
surface-selected), borders (border, border-subtle, border-control, border-strong), text levels (text,
text-secondary, text-muted, text-faint, text-fainter), accent, link and link-hover, status tones (succeeded, dead,
retry, processing, pending, paused, neutral), banner sets (danger, warning, paused, info; each bg, border, fg) and
the replay tag (border, fg). These SHALL be the only hex colour values in the repository's source.

#### Scenario: Status tokens match the handoff
- **WHEN** the token file is inspected
- **THEN** `--wo-status-succeeded` is `#3fb97f`, `--wo-status-dead` is `#f0525e`, `--wo-status-retry` is `#e5a43b`, `--wo-status-processing` is `#4aa3ff`, `--wo-status-pending` is `#8b929c`, `--wo-status-paused` is `#a78bfa` and `--wo-status-neutral` is `#6b7078`

#### Scenario: Dark only
- **WHEN** the token file is inspected
- **THEN** there is exactly one colour token set, `color-scheme` is `dark`, and no light-theme or `.dark`-scoped variable set exists

#### Scenario: No hex colours outside the token layer
- **WHEN** `npm run test` runs
- **THEN** a guard test scanning `src/**/*.{ts,tsx}` (excluding the generated `src/api/schema.ts`) finds no hex colour literal, and fails naming the file if one is added

### Requirement: shadcn variables alias project tokens
Every shadcn variable SHALL be defined as a reference to a `--wo-*` token, not as a literal colour, so shadcn
primitives render with the project palette. This covers `--background`, `--foreground`, `--card`, `--popover`,
`--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-*` and
`--sidebar-*`.

#### Scenario: Primary uses the brand accent
- **WHEN** a shadcn `Button` with the default variant renders
- **THEN** its background resolves to `--wo-accent` and its focus ring to `--wo-accent`

#### Scenario: shadcn accent is a surface, not the brand colour
- **WHEN** the token file is inspected
- **THEN** `--accent` references a surface token (`--wo-surface-selected`) and `--primary` references `--wo-accent`

### Requirement: Tokens exposed as Tailwind utilities
The `@theme inline` block SHALL expose project tokens as Tailwind colours (surfaces, borders, `fg` text levels,
`link`, `status-*`, `banner-*`, `replay-*`), radii (`xs` 4 px, `sm` 5 px, `md` 6 px, `lg` 8 px, `xl` 10 px),
typography sizes (label 11 px, badge 11.5 px, ui 13 px, dialog title 15 px, title 16 px, connect title 20 px, KPI
22 px) and the `wo-pulse` animations, so components style with utilities such as `bg-surface-raised`,
`text-status-dead`, `bg-status-dead/10`, `rounded-lg`, `text-label`.

#### Scenario: Status utility with opacity
- **WHEN** a component uses `bg-status-retry/10 border-status-retry/25 text-status-retry`
- **THEN** the build emits those classes resolving to the retry token with the given alpha

### Requirement: Typography and fonts
The app SHALL load Geist (400, 500, 600) and Geist Mono (400, 500, 600) self-hosted from `@fontsource/geist-sans` and
`@fontsource/geist-mono`, with no request to a third-party font host. `font-sans` SHALL resolve to Geist and
`font-mono` to Geist Mono, each with a system fallback, and the body text SHALL be 13 px with 1.45 line height.

#### Scenario: Offline font loading
- **WHEN** `npm run build` completes
- **THEN** the Geist font files are emitted under `dist/` and no file in `dist/` references `fonts.googleapis.com` or `fonts.gstatic.com`

#### Scenario: Monospace utility
- **WHEN** an element has the `font-mono` class
- **THEN** its computed font family starts with the Geist Mono family

#### Scenario: KPI weight
- **WHEN** a KPI value is shown in Geist Mono at weight 600
- **THEN** the weight comes from a loaded Geist Mono 600 file, not from a synthetic bold

### Requirement: Motion respects reduced-motion
The pulse animations (`wo-pulse` 1.2 s for processing/in-progress glyphs, 1.6 s variant for live dots) SHALL only
run when the user has not requested reduced motion.

#### Scenario: Reduced motion
- **WHEN** the user agent reports `prefers-reduced-motion: reduce`
- **THEN** pulsing status glyphs render static at full opacity

### Requirement: JSON syntax tokens
The token set SHALL include a JSON syntax group, exposed as Tailwind colours (for example `text-syntax-string`):
- `--wo-syntax-key`, an alias of the link token
- `--wo-syntax-string`, the prototype's green `#7fd1a8`
- `--wo-syntax-number`, the prototype's amber, defined as its own token even when it shares the retry hue
- `--wo-syntax-boolean`, the prototype's violet `#c792ea`
- `--wo-syntax-null`, an alias of the faint text token
- `--wo-syntax-punctuation`, an alias of the secondary text token
- `--wo-syntax-line-number`, an alias of the fainter text token

New hex values SHALL appear only in the token layer. Components SHALL use the syntax tokens, never status tokens, for
code colouring.

#### Scenario: Syntax tokens defined
- **WHEN** the token file is inspected
- **THEN** `--wo-syntax-string` is `#7fd1a8`, `--wo-syntax-boolean` is `#c792ea`, and `--wo-syntax-key` references the link token

#### Scenario: Guard still passes
- **WHEN** `npm run test` runs after the syntax tokens are added
- **THEN** the no-hex guard finds no hex literal in `src/**/*.{ts,tsx}`

### Requirement: New-row highlight
The token set SHALL include a new-row highlight (a faint accent-tinted background plus a 2 px accent inset bar on the
leading edge, derived from the accent token with `color-mix`, no new hex values) exposed as Tailwind utilities, and a
highlight animation that fades the background out over about 2–3 s. Under `prefers-reduced-motion: reduce` the
highlight SHALL appear without animation and be removed when the highlight period ends.

#### Scenario: Highlight with motion
- **WHEN** a row receives the new-row highlight and motion is allowed
- **THEN** it shows the accent tint and inset bar, which fade out within about 3 s

#### Scenario: Highlight with reduced motion
- **WHEN** the user agent reports `prefers-reduced-motion: reduce`
- **THEN** the row shows the static highlight with no slide or fade animation

