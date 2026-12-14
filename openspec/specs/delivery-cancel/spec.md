# delivery-cancel Specification

## Purpose
TBD - created by archiving change delivery-detail. Update Purpose after archive.
## Requirements
### Requirement: Cancel availability
The detail SHALL offer **Cancel** only when `canCancel(delivery.status)` is true (`pending`, `retry_scheduled`), paused
deliveries included.

#### Scenario: Availability per status
- **WHEN** the detail renders each of the six delivery statuses
- **THEN** Cancel is offered for `pending` and `retry_scheduled` only

#### Scenario: Paused delivery
- **WHEN** a `pending` delivery is paused
- **THEN** Cancel is offered

### Requirement: Cancel confirmation
Cancel SHALL open a confirmation dialog and SHALL NOT send a request before it is confirmed. The dialog SHALL name the
destination and explain that:
- the delivery will never be attempted again, and this can't be undone
- attempts already made are kept, and the event and its other deliveries are not changed
- replaying the event later creates a new delivery

Its buttons SHALL be labelled "Keep delivery" and "Cancel delivery", and "Keep delivery" SHALL have the initial focus.

If the delivery stops being cancellable while the dialog is open, the dialog SHALL stay open, say so with the current
status, and disable "Cancel delivery".

#### Scenario: Keep
- **WHEN** the user opens the dialog and chooses "Keep delivery"
- **THEN** the dialog closes and no cancel request is sent

#### Scenario: Claimed while confirming
- **WHEN** the dialog is open and a poll returns the delivery as `processing`
- **THEN** the dialog says that the delivery is now processing and "Cancel delivery" is disabled

### Requirement: Cancel request and success
Confirming SHALL send one `POST /api/v1/deliveries/{id}/cancel` without a body. While it is in flight, both buttons
SHALL be disabled, the confirm button SHALL show a busy label, and the dialog SHALL NOT be dismissible.

On `200`, which the API also returns for a delivery that was already cancelled:
- the dialog SHALL close and a success toast SHALL confirm the cancellation
- the detail SHALL show the returned delivery at once, and Cancel SHALL disappear
- the delivery, its attempts, its event, the event lists and the delivery lists SHALL be invalidated
- focus SHALL move to the Replay event button, because the Cancel button no longer exists

#### Scenario: Cancelled
- **WHEN** the user confirms and the API answers 200 with status `cancelled`
- **THEN** the dialog closes, the badge shows "Cancelled", Cancel is gone, and polling stops

#### Scenario: In flight
- **WHEN** the cancel request has not answered yet
- **THEN** both buttons are disabled and Escape does not close the dialog

#### Scenario: Stale poll
- **WHEN** a delivery request that started before the cancel answers `retry_scheduled` after the cancel succeeded
- **THEN** the detail does not go back to `retry_scheduled`

### Requirement: Cancel error handling
Errors SHALL be shown inside the dialog, branching on the HTTP status and never on message text:
- **409:** show the server's `detail` and the request id, and refetch the delivery and its attempts. "Cancel delivery"
  SHALL then be enabled only if the refetched delivery is cancellable.
- **404:** close the dialog, show an error toast with the request id, and show the retention state.
- **Network error:** say that the delivery may or may not have been cancelled and that trying again is safe, and
  refetch the delivery.
- **Any other error:** show the `detail` and the request id, and allow another try.

A 409, a 404 and a network error SHALL also refresh the delivery lists, because the listed status may be out of date. The
retention state applies to the delivery detail; the Deliveries list has no such state and shows only the toast.

A 401 SHALL follow the global rule. No error SHALL be shown both in the dialog and in a toast.

#### Scenario: Lost the race with the worker
- **WHEN** the cancel answers 409 "Delivery is processing and cannot be cancelled." with request id `req-4`
- **THEN** the dialog shows that detail and `req-4`, the delivery and attempts are requested again, and after the
  delivery returns as `processing`, "Cancel delivery" is disabled

#### Scenario: Unknown outcome
- **WHEN** the cancel request gets no response
- **THEN** the dialog says that the delivery may or may not have been cancelled, and the delivery is refetched

#### Scenario: Delivery removed
- **WHEN** the cancel answers 404
- **THEN** the dialog closes and the detail shows the retention state

#### Scenario: Lists refreshed
- **WHEN** a cancel started from the Deliveries list answers 409
- **THEN** the deliveries list is requested again

