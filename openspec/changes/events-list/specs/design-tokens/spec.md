## ADDED Requirements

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
