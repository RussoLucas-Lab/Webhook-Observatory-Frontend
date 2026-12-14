# status-system Specification

## Purpose
TBD - created by archiving change design-foundations. Update Purpose after archive.
## Requirements
### Requirement: Single status map for every kind
`src/lib/status.ts` SHALL export one map from status kind (`delivery`, `attempt`, `endpoint`, `destination`,
`event`) and value to `{ tone, icon, label, pulse?, strong? }`. Value types SHALL come from the generated
`src/api/schema.ts` enums (`DeliveryStatus`, `AttemptOutcome`, `EndpointStatus`, `DestinationStatus`,
`OverallDeliveryStatus`), and each kind's map SHALL be exhaustive so a new enum value fails `npm run typecheck`. The
delivery kind SHALL also contain the UI-only value `paused`.

| Kind | Value | Label | Tone | Flags |
|---|---|---|---|---|
| delivery | pending | Pending | pending | |
| delivery | processing | Processing | processing | pulse |
| delivery | retry_scheduled | Retry scheduled | retry | |
| delivery | succeeded | Succeeded | succeeded | |
| delivery | dead_letter | Dead letter | dead | strong |
| delivery | cancelled | Cancelled | neutral | |
| delivery | paused (derived) | Paused — destination disabled | paused | |
| event | no_deliveries | No deliveries | neutral | |
| event | failed | Failed | dead | |
| event | in_progress | In progress | processing | pulse |
| event | succeeded | Succeeded | succeeded | |
| event | cancelled | Cancelled | neutral | |
| attempt | in_progress | In progress | processing | pulse |
| attempt | success | Success | succeeded | |
| attempt | retryable_error | Retryable error | retry | |
| attempt | permanent_error | Permanent error | dead | |
| attempt | abandoned | Abandoned | paused | |
| endpoint, destination | active | Active | succeeded | |
| endpoint, destination | disabled | Disabled | pending | |
| endpoint | revoked | Revoked | dead | |

#### Scenario: Every known value maps as specified
- **WHEN** `getStatusMeta(kind, value)` is called for every row of the table
- **THEN** it returns the listed label, tone and flags and a defined icon, with `unknown` not set

#### Scenario: Unknown value falls back safely
- **WHEN** `getStatusMeta("delivery", "teleported")` is called
- **THEN** it returns tone `pending`, a help icon, label `teleported` and `unknown: true`, without throwing

#### Scenario: Value lists cover the enums
- **WHEN** the exported runtime value lists are compared with the schema unions
- **THEN** each list contains every enum value exactly once (enforced at compile time)

### Requirement: Paused derivation
`isPaused(delivery, destination)` SHALL return `true` only when the delivery status is `pending` or
`retry_scheduled` and the destination status is `disabled`. `deliveryDisplayStatus(delivery, destination)` SHALL
return `"paused"` in that case and the raw delivery status otherwise.

#### Scenario: Pending with disabled destination
- **WHEN** the delivery is `pending` or `retry_scheduled` and the destination is `disabled`
- **THEN** `isPaused` is `true` and `deliveryDisplayStatus` is `"paused"`

#### Scenario: Active destination or other status
- **WHEN** the destination is `active`, or the delivery status is `processing`, `succeeded`, `dead_letter` or `cancelled`
- **THEN** `isPaused` is `false` and `deliveryDisplayStatus` is the raw status

#### Scenario: Destination not resolved
- **WHEN** the destination argument is `undefined`
- **THEN** `isPaused` is `false`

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

### Requirement: Recovered derivation
`isRecovered(summary)` SHALL return `true` only when `overall_status` is `failed` and `by_status.succeeded` is
greater than 0. The event keeps its `failed` status; recovery is an extra marker.

#### Scenario: Failed then replayed successfully
- **WHEN** the summary is `failed` with `by_status.dead_letter = 1` and `by_status.succeeded = 1`
- **THEN** `isRecovered` is `true`

#### Scenario: Failed without success
- **WHEN** the summary is `failed` with `by_status.succeeded = 0`
- **THEN** `isRecovered` is `false`

#### Scenario: Succeeded event
- **WHEN** the summary is `succeeded`
- **THEN** `isRecovered` is `false`

### Requirement: Terminal and cancellable statuses
`isTerminal(status)` SHALL return `true` exactly for `succeeded`, `dead_letter` and `cancelled`.
`canCancel(status)` SHALL return `true` exactly for `pending` and `retry_scheduled`. Both SHALL return `false` for
unknown strings.

#### Scenario: All delivery statuses
- **WHEN** both functions are evaluated for each of the six delivery statuses
- **THEN** `isTerminal` is true only for `succeeded`, `dead_letter`, `cancelled` and `canCancel` only for `pending`, `retry_scheduled`

#### Scenario: Unknown status
- **WHEN** either function receives `"teleported"`
- **THEN** it returns `false`

### Requirement: Tone exposed for non-Tailwind consumers
`statusToneVar(tone)` SHALL return the CSS variable reference for a tone (e.g. `var(--wo-status-dead)`), so charts
and inline SVG use the same tokens as badges.

#### Scenario: Tone variable
- **WHEN** `statusToneVar("retry")` is called
- **THEN** it returns `var(--wo-status-retry)`

