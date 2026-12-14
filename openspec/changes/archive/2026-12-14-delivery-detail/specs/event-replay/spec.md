## MODIFIED Requirements

### Requirement: Replay preselection
When the dialog opens from an event, it SHALL preselect, in order of preference:
1. the destination of the most recent `dead_letter` delivery of the event, if that destination is active
2. otherwise the first active linked destination
3. otherwise nothing

When it opens from a delivery, it SHALL preselect that delivery's destination if it is active, and otherwise nothing.
It SHALL NOT fall back to a different destination.

The Replay submit button SHALL be disabled while nothing is selected.

#### Scenario: Preselect the failed destination
- **WHEN** the event's latest dead-lettered delivery went to the active destination `billing-api`
- **THEN** `billing-api` is selected when the dialog opens

#### Scenario: Nothing selectable
- **WHEN** every destination of the project is disabled
- **THEN** nothing is selected, a note explains that a destination must be enabled first, and the Replay button is disabled

#### Scenario: Opened from a delivery
- **WHEN** the dialog opens from a delivery to the active destination `crm-sync`, and the event's latest dead letter went
  to `billing-api`
- **THEN** `crm-sync` is selected

#### Scenario: Opened from a delivery to a disabled destination
- **WHEN** the dialog opens from a delivery whose destination is disabled, and other destinations are active
- **THEN** nothing is selected until the user chooses a destination

### Requirement: Replay success
On `201` the app SHALL do all of the following:
- the dialog SHALL close
- a success toast SHALL say the replay was queued to the destination (name) and show the new delivery's short id
- when the dialog was opened from a delivery, the toast SHALL also offer "View delivery", which navigates to
  `/deliveries/<new delivery id>`; the current delivery SHALL stay on screen until then
- the event detail SHALL be refetched, so the new `pending` replay row appears and polling resumes
- event lists (`events.lists()`) and delivery lists SHALL be invalidated

#### Scenario: Replay queued
- **WHEN** the API answers 201 with a delivery `{status:"pending", is_replay:true}`
- **THEN** the dialog closes, a toast names the destination, and after the refetch the deliveries panel shows the new replay row

#### Scenario: Replay queued from a delivery
- **WHEN** a replay started from a delivery answers 201 and the user activates "View delivery" in the toast
- **THEN** the app navigates to the new delivery's page

### Requirement: Replay error handling
Replay errors SHALL be shown inside the dialog (no generic toast), branching on HTTP status and never on message text:
- **409:** show the server `detail` (destination disabled) and the request id, refresh the destination list (the
  status changed), and clear the selection if the selected destination is now disabled.
- **422:** show the field message for `["body","destination_id"]` (for example, the destination is not in the event's
  project) or, without a field error, the problem `detail`. Show the request id and refresh the destination list.
- **404:** close the dialog, show an error toast with the request id, and switch the screen to the retention
  not-found state. When the dialog was opened from a delivery, that is the delivery's retention state.
- **Network error (no response):** show a warning that the replay may or may not have been created and to check the
  event's deliveries before retrying, and refetch the event.
- **5xx:** show the `detail` and the request id.

After any error the submit button SHALL become available again. A 401 SHALL follow the global rule (clear the key, go
to Connect).

#### Scenario: Destination disabled meanwhile
- **WHEN** the replay answers 409 "Destination is disabled and cannot receive new deliveries." with request id `req-7`
- **THEN** the dialog shows that detail and `req-7`, the destinations are re-requested, and the now-disabled destination is not selectable

#### Scenario: Destination in another project
- **WHEN** the replay answers 422 with `errors: [{loc:["body","destination_id"], msg:"Destination not found in the event's project."}]`
- **THEN** that message is shown in the dialog with the request id

#### Scenario: Unknown outcome
- **WHEN** the replay request fails without a response
- **THEN** the dialog warns that the replay may have been created, and the event is refetched

#### Scenario: Event removed
- **WHEN** the replay answers 404
- **THEN** the dialog closes and the page shows the retention not-found state

#### Scenario: Event removed while replaying from a delivery
- **WHEN** a replay started from a delivery answers 404
- **THEN** the dialog closes, the delivery is refetched, and its retention state is shown
