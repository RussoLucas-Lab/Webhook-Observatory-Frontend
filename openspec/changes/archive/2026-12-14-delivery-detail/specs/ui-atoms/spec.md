## ADDED Requirements

### Requirement: ConfirmDialog
`ConfirmDialog` SHALL be a presentational, controlled confirmation built on the shadcn `AlertDialog`. It SHALL take a
title, a description, optional extra content (for example an inline error), the labels of both buttons, a `pending`
flag, a flag that disables only the confirm button, and callbacks for confirm and open change.
- Activating confirm SHALL call the callback and SHALL NOT close the dialog; the caller closes it.
- The dismiss button SHALL have the initial focus.
- While `pending`, both buttons SHALL be disabled and the dialog SHALL NOT be dismissible.
- Clicking outside SHALL NOT close it.
- The caller SHALL be able to choose the element that receives focus after closing.

#### Scenario: Confirm keeps the dialog open
- **WHEN** the user activates the confirm button
- **THEN** the confirm callback is called once and the dialog stays open until the caller closes it

#### Scenario: Pending
- **WHEN** the dialog renders with `pending` and the user presses Escape
- **THEN** the open-change callback is not called and both buttons are disabled

## MODIFIED Requirements

### Requirement: Timestamp and Countdown
`Timestamp` SHALL render a `<time>` element whose `dateTime` is the ISO value, showing `formatRelative` text that
refreshes about every 15 s and a tooltip with `formatUtc` reachable by hover and keyboard focus; `null` renders `—`.
With `display="clock"` it SHALL show `formatUtcTime` in monospace instead of the relative text, with the same tooltip.
`Countdown` SHALL render `formatCountdown` for a target time, refreshing every second, with an optional prefix
(e.g. "retry in"), `role="timer"` and no per-second live announcement, also when it is inside a live region such as a
`Banner`. Both SHALL share one timer per refresh interval across all mounted instances.

#### Scenario: Relative with UTC tooltip
- **WHEN** a `Timestamp` for a time 2 minutes ago is focused
- **THEN** it shows `2m ago` and a tooltip shows the absolute UTC time

#### Scenario: Clock display
- **WHEN** a `Timestamp` with `display="clock"` renders `2026-12-10T14:10:00.500000Z` and is focused
- **THEN** it shows `14:10:00.500` and the tooltip shows `2026-12-10 14:10:00 UTC`

#### Scenario: Countdown reaches zero
- **WHEN** a `Countdown` with prefix "retry in" targets 2 s ahead and 3 s pass
- **THEN** it first shows `retry in 2s` and then `due`

#### Scenario: Countdown inside a banner
- **WHEN** a `Countdown` renders inside a `Banner` with role `status`
- **THEN** the countdown element has `aria-live="off"`

#### Scenario: Shared timer
- **WHEN** many `Countdown` instances are mounted
- **THEN** a single 1 s interval drives them, and it is cleared when the last one unmounts
