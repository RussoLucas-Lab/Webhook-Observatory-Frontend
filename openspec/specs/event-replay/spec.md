# event-replay Specification

## Purpose
TBD - created by archiving change event-detail. Update Purpose after archive.
## Requirements
### Requirement: Replay dialog destination list
Activating **Replay** SHALL open a modal dialog titled "Replay event <short id>", with the text "Creates a new
delivery to the chosen destination. Existing deliveries are untouched."
- **Sources:** the dialog SHALL list every destination of the event's project. It SHALL load them from
  `GET /api/v1/projects/{project_id}/destinations` (all pages), refreshed each time the dialog opens. It SHALL mark as
  "linked" those returned by `GET /api/v1/endpoints/{endpoint_id}/destinations` (all pages).
- **Order:** linked destinations SHALL come first, then the rest, each group sorted by name.
- **Selection:** active destinations SHALL be selectable through a keyboard-navigable radio group. Disabled
  destinations SHALL be shown dimmed with a "disabled" note, and SHALL NOT be selectable.
- **Linked list fails:** if only the linked list fails to load, the destinations SHALL still be listed, without
  "linked" notes.
- **Loading:** while the destinations load, the dialog SHALL show skeleton rows.
- **Load error:** if the destinations fail to load, the dialog SHALL show an inline error with the request id and a
  Retry.

#### Scenario: Linked first, disabled unselectable
- **WHEN** the project has `billing-api` (linked, active), `crm-sync` (linked, active), `slack-alerts` (active) and `warehouse-hook` (disabled)
- **THEN** they are listed in that order, the first two marked "linked", and `warehouse-hook` dimmed with "disabled" and not selectable

#### Scenario: Fresh statuses
- **WHEN** the dialog opens
- **THEN** the project destinations are requested again even if the name index cached them recently

#### Scenario: Linked lookup fails
- **WHEN** the endpoint linked-destinations request fails
- **THEN** all project destinations are still listed and selectable by status, without "linked" notes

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

### Requirement: Empty project
When the event's project has no destinations, the dialog SHALL show an empty state ("This project has no
destinations") with a link to the project, and no enabled submit button.

#### Scenario: No destinations
- **WHEN** the project destinations list is empty
- **THEN** the empty state with a link to `/projects/<project_id>` is shown and Replay is disabled

### Requirement: Single in-flight replay
Submitting SHALL send exactly one `POST /api/v1/events/{id}/replay` with body `{ "destination_id": "<selected>" }`,
and nothing else. From the first activation until the request settles:
- the submit button SHALL be disabled with a busy label
- further activations (including rapid double clicks before re-render) SHALL NOT send another request
- the dialog SHALL NOT be dismissible

#### Scenario: Double click
- **WHEN** the user double-clicks Replay
- **THEN** exactly one replay request is sent

#### Scenario: In flight
- **WHEN** the replay request has not yet answered
- **THEN** the submit button is disabled, Cancel is disabled, and Escape does not close the dialog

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

