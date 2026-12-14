## MODIFIED Requirements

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
