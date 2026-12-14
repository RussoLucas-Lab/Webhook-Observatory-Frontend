## MODIFIED Requirements

### Requirement: Countdown eligibility
`hasCountdown(delivery, destination)` SHALL return `true` for `retry_scheduled` and `pending` deliveries that are not
paused, and `false` otherwise. The worker skips disabled destinations, so `next_attempt_at` means nothing while a
delivery is paused.

#### Scenario: Paused pending delivery
- **WHEN** a `pending` delivery's destination is `disabled`
- **THEN** `hasCountdown` is `false`

#### Scenario: Paused retry
- **WHEN** a `retry_scheduled` delivery's destination is `disabled`
- **THEN** `hasCountdown` is `false`, and the event detail's deliveries panel shows "paused" instead of a countdown

#### Scenario: Retry scheduled
- **WHEN** a delivery is `retry_scheduled` (destination active or unresolved)
- **THEN** `hasCountdown` is `true`
