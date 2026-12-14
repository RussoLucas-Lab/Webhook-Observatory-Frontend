## ADDED Requirements

### Requirement: UTC clock time
`formatUtcTime(iso)` SHALL return the time of day as `HH:mm:ss.SSS` in UTC regardless of the runtime time zone, and `—`
for missing or unparsable input. Digits beyond milliseconds SHALL be dropped.

#### Scenario: Microsecond input
- **WHEN** called with `2026-12-10T14:10:00.500123Z`
- **THEN** it returns `14:10:00.500`

#### Scenario: Missing value
- **WHEN** called with `null`
- **THEN** it returns `—`
