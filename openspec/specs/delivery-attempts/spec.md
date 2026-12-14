# delivery-attempts Specification

## Purpose
TBD - created by archiving change delivery-detail. Update Purpose after archive.
## Requirements
### Requirement: Attempt timeline
The detail SHALL show the attempts from `GET /api/v1/deliveries/{id}/attempts` as an ordered vertical timeline titled
"Attempts", in API order (ascending `attempt_number`). Each item SHALL show:
- its `attempt_number`
- the `StatusBadge` of kind `attempt` for `outcome`
- the `HttpStatus` for `http_status` (`—` when null)
- `duration_ms` through `formatDuration` (`—` when null)
- the start and end as clock times, "<started> → <finished>", with `—` while `finished_at` is null
- `error_code` as an `ErrorCodeChip`, followed by `error_message`, each only when present

The timeline SHALL render the attempts it receives and SHALL NOT assume that their number equals `attempt_count`.

#### Scenario: §12 attempts
- **WHEN** the §12 attempts list renders
- **THEN** three items appear in order: "Retryable error" with `500`, `118 ms` and `http_500`; "Retryable error" with
  `—`, `10.0 s` and `timeout`; and "Abandoned" with `—`, `—` and `lease_expired`

#### Scenario: Successful attempt
- **WHEN** an attempt has outcome `success`, `http_status` 200 and null error fields
- **THEN** the "Success" badge and `200` are shown, with no error chip or message

#### Scenario: Unknown code
- **WHEN** an attempt has `error_code` `quantum_flux`
- **THEN** the raw code is shown in the chip

### Requirement: In-progress and abandoned attempts
- An `in_progress` attempt SHALL show the pulsing badge (static under reduced motion).
- An `abandoned` attempt SHALL explain that the worker's lease expired, that the request may or may not have reached
  the destination, and that the attempt still counts. The server's `error_message` SHALL also be shown.

#### Scenario: Running attempt
- **WHEN** an attempt is `in_progress` with `finished_at` null
- **THEN** the "In progress" badge is shown and the end time and duration are `—`

#### Scenario: Abandoned attempt
- **WHEN** an attempt is `abandoned`
- **THEN** the worker-lease explanation is shown on that item

### Requirement: Response excerpt
An attempt whose `response_excerpt` is not null SHALL have a collapsible section labelled "Response excerpt · first 2 KB
of response", expanded at first.
- The toggle SHALL be a button with `aria-expanded`, and its accessible name SHALL include the attempt number.
- The text SHALL be shown verbatim in monospace, as text and never as HTML, in an area with its own scroll.
- The empty string SHALL show "Empty response body".
- When `response_excerpt` is null, the section SHALL NOT be shown.
- A toggled section SHALL keep its state when polling updates the timeline.

#### Scenario: Toggle an excerpt
- **WHEN** the user activates the toggle of an expanded excerpt and a poll then updates the attempts
- **THEN** the excerpt stays hidden and the toggle has `aria-expanded="false"`

#### Scenario: HTML response
- **WHEN** the excerpt is `<h1>503</h1>`
- **THEN** that exact text is shown and no heading is created

#### Scenario: Empty versus no response
- **WHEN** one attempt has `response_excerpt` `""` and another has null
- **THEN** the first shows "Empty response body" and the second has no excerpt section

### Requirement: Attempts follow the delivery
The attempts SHALL be requested only after the delivery has loaded. They SHALL be refetched:
- about every 2 s, under the same conditions as the delivery
- immediately whenever the loaded delivery's `updated_at` changes, replacing any attempts request already in flight

The timeline SHALL therefore include the final attempt's result after the delivery becomes terminal, even though
polling has stopped.

#### Scenario: Final fetch after the terminal transition
- **WHEN** the attempts show attempt 1 as `in_progress` and a delivery poll returns `succeeded`
- **THEN** the attempts are requested once more after that response, attempt 1 shows "Success", and no further requests
  are sent

#### Scenario: Attempts request already in flight
- **WHEN** an attempts request is in flight at the moment the delivery becomes terminal
- **THEN** its response is discarded and a new attempts request decides what is shown

#### Scenario: No attempts request for a missing delivery
- **WHEN** the first load of the delivery answers 404
- **THEN** the attempts are not requested

### Requirement: Attempts empty, loading and error states
- While the attempts load for the first time, the timeline SHALL show skeletons and the rest of the detail SHALL stay
  usable.
- With no attempts, it SHALL show "No attempts yet", or "Cancelled before the first attempt" for a `cancelled`
  delivery.
- If the first load fails with anything other than 404, the timeline SHALL show an inline error with the request id
  when there is one, and Retry. The header, banner and actions SHALL stay visible.
- A failed background refetch SHALL keep the attempts already shown.

#### Scenario: Pending delivery
- **WHEN** a `pending` delivery has no attempts
- **THEN** the timeline shows "No attempts yet"

#### Scenario: Attempts fail to load
- **WHEN** the delivery is terminal and the attempts keep answering 500 with request id `req-3`
- **THEN** the delivery header stays visible, the timeline shows the error with `req-3`, and Retry requests only the
  attempts

