## MODIFIED Requirements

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
