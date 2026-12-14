## ADDED Requirements

### Requirement: Counts
`formatCount(n)` SHALL return a whole number with commas between thousands, regardless of the runtime locale, and `—` for
missing, negative or non-finite input.

#### Scenario: Grouping
- **WHEN** called with 0, 128, 12840 and `null`
- **THEN** it returns `0`, `128`, `12,840` and `—`

### Requirement: Percentages
`formatPercent(ratio)` SHALL turn a ratio from 0 to 1 into a percentage with one decimal. Only 1 SHALL give `100%` and
only 0 SHALL give `0%`: other values SHALL stay between `0.1%` and `99.9%`. It SHALL return `—` for missing or
non-finite input and for values outside 0 to 1.

#### Scenario: Rounding
- **WHEN** called with 0.9609, 0.9999, 0.0002, 1, 0 and `null`
- **THEN** it returns `96.1%`, `99.9%`, `0.1%`, `100%`, `0%` and `—`

### Requirement: UTC bucket labels
`formatUtcHour(iso)` SHALL return `HH:mm` and `formatUtcDay(iso)` SHALL return `MMM DD` with an English month, both in UTC
regardless of the runtime time zone and locale, and `—` for missing or unparsable input.

#### Scenario: Labels
- **WHEN** both are called with `2026-12-09T23:00:00Z` in a runtime at UTC+2
- **THEN** they return `23:00` and `Dec 09`
