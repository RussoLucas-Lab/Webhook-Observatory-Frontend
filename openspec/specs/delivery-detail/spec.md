# delivery-detail Specification

## Purpose
TBD - created by archiving change delivery-detail. Update Purpose after archive.
## Requirements
### Requirement: Delivery id validation and loading
The `/deliveries/:id` route SHALL render the Delivery detail screen (lazily loaded) instead of the placeholder.
- When `:id` is not a valid UUID, the screen SHALL show a not-found state stating that the id is not a valid delivery
  id, with a link to Deliveries, and SHALL NOT request the delivery or its attempts.
- Otherwise it SHALL load `GET /api/v1/deliveries/{id}` through a query keyed by `queryKeys.deliveries.detail(id)`.
- The page and the side sheet SHALL render the same delivery content and share the same cached data.
- The breadcrumbs SHALL keep the existing "Deliveries / <short id>" form.

#### Scenario: Deep link
- **WHEN** a connected user opens `/deliveries/d1000001-0000-4000-8000-000000000001`
- **THEN** that delivery is requested and its detail renders inside the shell

#### Scenario: Malformed id
- **WHEN** the user opens `/deliveries/not-a-uuid`
- **THEN** a not-found state about an invalid delivery id is shown with a link to `/deliveries`, and no delivery
  request is sent

### Requirement: Delivery header and metadata
The header SHALL show the delivery id as an `IdChip`, the `StatusBadge` of kind `delivery` for
`deliveryDisplayStatus(delivery, destination)`, and a `ReplayTag` when `is_replay` is true. The metadata SHALL show:
- **Destination**: the resolved name (short-id fallback), linking to `/destinations/<destination_id>`
- **Event**: the event's short id in monospace, linking to `/events/<event_id>`
- **Attempts**: `attempt_count / max_attempts`
- **Last error**: `last_error_code` as an `ErrorCodeChip`, unknown codes as received, or `—`
- **Created**: a `Timestamp`
- **Completed**: a `Timestamp`, or `—` while `completed_at` is null

#### Scenario: Dead-lettered delivery
- **WHEN** the §12 delivery `d1000001…` renders and the index names its destination `Billing`
- **THEN** the header shows `d1000001` and the "Dead letter" badge, and the metadata shows `Billing`, `a80f3c21`
  linking to its event, `5 / 5`, `http_500` and both times

#### Scenario: Unresolved destination
- **WHEN** the destination is not in the name index
- **THEN** its first 8 characters are shown, still linking to the destination, and the badge shows the API status

#### Scenario: Unknown error code
- **WHEN** `last_error_code` is `quantum_flux`
- **THEN** the raw string is shown in the chip

### Requirement: Status banner
The detail SHALL show at most one banner, chosen in this order:
1. **Paused** (`isPaused`): the paused variant, saying that the destination is disabled and that the delivery resumes
   when it is enabled again. It SHALL NOT show a countdown, even for `retry_scheduled`.
2. **`retry_scheduled`**: the warning variant, "Retry scheduled", with a live `Countdown` to `next_attempt_at`.
3. **`pending`**: the info variant, saying that the delivery is waiting for a worker, with a `Countdown` to
   `next_attempt_at` that reads `due` once that time has passed.
4. **`dead_letter`**: the danger variant, with the reason in plain words.

Other statuses SHALL show no banner. The banners of cancellable deliveries (1 to 3) SHALL contain the Cancel action.

| `dead_letter_reason` | Text |
|---|---|
| `max_attempts_exhausted` | Every allowed attempt failed. |
| `non_retryable_response` | The destination answered with a status that is not retried. |
| `destination_rejected` | The destination could not be used: its URL was rejected or its auth header could not be read. |
| `retries_not_enabled` | Retries were not enabled when this delivery failed. |
| any other value | the raw value in monospace |

#### Scenario: Retry scheduled
- **WHEN** a delivery is `retry_scheduled` with `next_attempt_at` 18 s ahead and an active destination
- **THEN** the warning banner shows a countdown reading `18s`, with Cancel

#### Scenario: Pending
- **WHEN** a delivery is `pending` with an active destination and its `next_attempt_at` has passed
- **THEN** the info banner says that it is waiting for a worker and shows `due`, with Cancel

#### Scenario: Paused retry
- **WHEN** a `retry_scheduled` delivery's destination is `disabled`
- **THEN** the paused banner is shown with Cancel, the badge reads "Paused — destination disabled", and the delivery
  detail shows no countdown

#### Scenario: Known reason
- **WHEN** a `dead_letter` delivery has the reason `max_attempts_exhausted`
- **THEN** the danger banner reads "Every allowed attempt failed."

#### Scenario: Unknown reason
- **WHEN** `dead_letter_reason` is `cosmic_rays`
- **THEN** the danger banner shows `cosmic_rays` without errors

### Requirement: Footer text
The detail SHALL show one line describing what happens next, with `n` as `attempt_count` and `max` as `max_attempts`:
- `retry_scheduled`, not paused: "Next retry in <countdown>" and "attempt n+1 of max"; once due, "Next retry due"
- `pending`, not paused: "Waiting for a worker" and "attempt n+1 of max"
- paused: "Paused" and "n of max attempts used"
- `processing`: "Attempt n of max in progress"
- `succeeded`: "Delivered on attempt n of max"
- `dead_letter`: "No more attempts. Replay the event to send it again."
- `cancelled`: "Cancelled after n of max attempts."
- unknown status: "n of max attempts used"

It SHALL NOT show a computed backoff schedule.

#### Scenario: Retry footer
- **WHEN** the §12 `retry_scheduled` delivery (2 of 5 attempts used) renders with an active destination
- **THEN** the footer shows the next retry and "attempt 3 of 5", and no list of backoff delays

### Requirement: Fresh destination status
When the detail opens, it SHALL refresh the destinations of the delivery's project as soon as the name index knows that
project, unless the index has only just loaded them. The refreshed status SHALL drive the paused derivation in the
detail and wherever else the index is used.

#### Scenario: Destination disabled since the index was cached
- **WHEN** the index cached the destination as `active`, it has since been disabled, and the user opens a `pending`
  delivery to it
- **THEN** the project's destinations are requested again and the detail changes to paused

### Requirement: Polling while the delivery is open
The delivery SHALL be refetched about every 2 s while its status is `pending`, `processing` or `retry_scheduled` (paused
included) and the shell's Live toggle is on.
- Polling SHALL stop on a terminal status, on a 404, while Live is off, and while the browser tab is hidden.
- The detail SHALL report each successful update to the Live context.

#### Scenario: Stops when terminal
- **WHEN** a poll returns `succeeded`
- **THEN** no further periodic requests are sent for the delivery or its attempts

#### Scenario: Live off
- **WHEN** the user turns Live off while the delivery is `retry_scheduled`
- **THEN** polling stops, and it resumes when Live is turned back on

### Requirement: Replay event action
The detail SHALL offer **Replay event** for every delivery status. Activating it SHALL load the delivery's event (from
the cache when present) and open the existing Replay dialog for it.
- The detail SHALL NOT request the event before the action is activated.
- While the event loads, the button SHALL be disabled and show a busy label.
- If the event answers 404, the delivery SHALL be refetched, so the detail shows the retention state.
- Any other failure SHALL show an error toast, with the request id when there is one, and enable the button again.

#### Scenario: Open the dialog
- **WHEN** the user activates "Replay event" on a dead-lettered delivery to the active destination `Billing`
- **THEN** the event is loaded and the Replay dialog opens with `Billing` selected

#### Scenario: Event fails to load
- **WHEN** the event request answers 500 with request id `req-5`
- **THEN** an error toast shows the detail and `req-5`, no dialog opens, and the button is enabled

### Requirement: Delivery detail states
- While the first load is pending, the detail SHALL show skeletons for the header, metadata and timeline.
- A 404 from the delivery or from its attempts SHALL show the retention `NotFoundState` for the delivery. It takes
  precedence over data loaded earlier.
- Any other error on the first load SHALL show `ErrorState` with the message, the request id when there is one, and
  Retry. A network error SHALL say that the API could not be reached, and SHALL NOT be presented as a server error.
- A background refetch that fails with anything other than 404 SHALL keep the loaded data on screen.
- A 401 SHALL follow the global rule (clear the key, go to Connect).

#### Scenario: Removed by retention
- **WHEN** `GET /api/v1/deliveries/{id}` answers 404
- **THEN** the detail says that the delivery was not found and may have been removed by retention

#### Scenario: Swept while open
- **WHEN** the detail is shown and a later refetch answers 404
- **THEN** it switches to the retention state and polling stops

#### Scenario: Server error
- **WHEN** the first load keeps answering 500 with request id `req-9`
- **THEN** the error state shows the detail and `req-9`, and Retry requests the delivery again

#### Scenario: API unreachable
- **WHEN** the first load gets no response
- **THEN** the error state says that the API could not be reached, without a request id, and the global banner appears

#### Scenario: Poll failure keeps data
- **WHEN** a background poll answers 500
- **THEN** the loaded delivery stays visible

