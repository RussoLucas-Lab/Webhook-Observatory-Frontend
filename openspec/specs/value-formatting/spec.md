# value-formatting Specification

## Purpose
TBD - created by archiving change design-foundations. Update Purpose after archive.
## Requirements
### Requirement: Formatters are pure and total
Every function in `src/lib/format.ts` SHALL be pure, take time-dependent input through an optional `now` argument
(epoch ms, defaulting to the current time), and SHALL return the placeholder `"—"` (exported as `EMPTY_VALUE`)
instead of throwing for `null`, `undefined`, `NaN`, negative sizes or unparsable dates.

#### Scenario: Invalid inputs
- **WHEN** `formatBytes(null)`, `formatDuration(NaN)`, `formatRelative("not-a-date")` or `formatUtc(null)` is called
- **THEN** each returns `"—"`

### Requirement: Byte sizes
`formatBytes(n)` SHALL use base 1024: integers with `B` below 1024, then one decimal with `KB`, `MB`, `GB`.

#### Scenario: Unit boundaries
- **WHEN** called with 0, 112, 1023, 1024, 2458 and 1048576
- **THEN** it returns `0 B`, `112 B`, `1023 B`, `1.0 KB`, `2.4 KB` and `1.0 MB`

### Requirement: Millisecond durations
`formatDuration(ms)` SHALL return `<n> ms` below 1000, `<n.n> s` below 60 s, `<m>m <ss>s` below 1 h and
`<h>h <mm>m` above.

#### Scenario: Duration boundaries
- **WHEN** called with 842, 999, 1000, 1234, 125000 and 3720000
- **THEN** it returns `842 ms`, `999 ms`, `1.0 s`, `1.2 s`, `2m 05s` and `1h 02m`

### Requirement: Relative time
`formatRelative(iso, now)` SHALL return `just now` under 5 s, then `<n>s ago`, `<n>m ago`, `<n>h ago`, `<n>d ago`
(floored), and `in <n>s` / `in <n>m` / `in <n>h` / `in <n>d` for future times beyond 5 s.

#### Scenario: Past times
- **WHEN** `now` is `2026-12-10T14:10:00Z` and the input is 3 s, 42 s, 2 min, 3 h and 5 d earlier
- **THEN** it returns `just now`, `42s ago`, `2m ago`, `3h ago` and `5d ago`

#### Scenario: Future time
- **WHEN** the input is 18 s after `now`
- **THEN** it returns `in 18s`

### Requirement: Absolute UTC
`formatUtc(iso)` SHALL return `YYYY-MM-DD HH:mm:ss UTC` in UTC regardless of the runtime time zone.

#### Scenario: Microsecond input
- **WHEN** called with `2026-12-10T14:05:11.384120Z`
- **THEN** it returns `2026-12-10 14:05:11 UTC`

### Requirement: Countdown
`formatCountdown(targetIso, now)` SHALL return the remaining time as `<s>s` under a minute, `<m>m <ss>s` under an
hour, `<h>h <mm>m` above, and `due` when the target is now or in the past.

#### Scenario: Remaining time
- **WHEN** the target is 18 s, 65 s and 899 s after `now`
- **THEN** it returns `18s`, `1m 05s` and `14m 59s`

#### Scenario: Past target
- **WHEN** the target is before `now` (e.g. a paused delivery's `next_attempt_at`)
- **THEN** it returns `due`

### Requirement: Short id
`shortId(id)` SHALL return the first 8 characters of the id, with no prefix.

#### Scenario: UUID
- **WHEN** called with `1c8f4b2e-6a3d-4c9e-8f10-2b7d5e9a0c31`
- **THEN** it returns `1c8f4b2e`

### Requirement: HTTP status class
`httpStatusClass(code)` SHALL return `1xx`, `2xx`, `3xx`, `4xx` or `5xx` by hundreds, and `none` for `null` or
values outside 100–599.

#### Scenario: Classes
- **WHEN** called with 101, 200, 302, 429, 503, `null` and 42
- **THEN** it returns `1xx`, `2xx`, `3xx`, `4xx`, `5xx`, `none` and `none`

### Requirement: UTC clock time
`formatUtcTime(iso)` SHALL return the time of day as `HH:mm:ss.SSS` in UTC regardless of the runtime time zone, and `—`
for missing or unparsable input. Digits beyond milliseconds SHALL be dropped.

#### Scenario: Microsecond input
- **WHEN** called with `2026-12-10T14:10:00.500123Z`
- **THEN** it returns `14:10:00.500`

#### Scenario: Missing value
- **WHEN** called with `null`
- **THEN** it returns `—`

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

