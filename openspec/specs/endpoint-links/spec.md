# endpoint-links Specification

## Purpose
The destinations linked to an endpoint, and adding or removing those links.
## Requirements
### Requirement: Linked destinations list
The screen SHALL list every destination linked to the endpoint, from `GET /api/v1/endpoints/<id>/destinations` following its
pages. Each one SHALL show its name, linking to `/destinations/<destination id>`, a "Disabled" status when it is disabled, and an
"Unlink" button named after it. The block SHALL say that links affect only future events.

Without links it SHALL say that events are stored but not forwarded. A failed load SHALL show the detail, the request id and Retry
inside the block.

#### Scenario: Linked, one disabled
- **WHEN** the endpoint is linked to "Billing" (active) and "Analytics" (disabled)
- **THEN** both are listed as links, and only "Analytics" shows "Disabled"

#### Scenario: No links
- **WHEN** the endpoint has no linked destinations
- **THEN** the block says that its events are stored but not forwarded, and offers "Link destination"

### Requirement: Linking a destination
"Link destination" SHALL open a combobox that filters the project's destinations by name and lists those that aren't linked yet,
including the disabled ones, marked as such. The destinations SHALL be requested when it opens, not before. Choosing one SHALL
close it and send one `PUT /api/v1/endpoints/<id>/destinations/<destination id>`, and then the linked list SHALL be requested
again.

It SHALL be usable with the keyboard alone: typing filters, the arrow keys move between options, Enter chooses, and Escape
closes and returns the focus to "Link destination".

When there is nothing to choose, it SHALL say which case it is: the project has no destinations (with a link to the project's
Destinations tab), all are linked already, or none matches the text. A failed load SHALL offer Retry.

#### Scenario: Link with the keyboard
- **WHEN** the user opens the combobox, types "bil", and presses the down arrow and Enter
- **THEN** one PUT for "Billing" is sent, and "Billing" appears in the list after the answer

#### Scenario: Already linked
- **WHEN** "Billing" is linked and the combobox is opened
- **THEN** "Billing" isn't one of the options

#### Scenario: Project without destinations
- **WHEN** the project has no destinations
- **THEN** the combobox says so and links to `/projects/<project id>?tab=destinations`

### Requirement: Unlinking a destination
"Unlink" SHALL send one `DELETE /api/v1/endpoints/<id>/destinations/<destination id>` without asking for confirmation, and then
the linked list SHALL be requested again. While it runs, that destination's button SHALL be disabled. Afterwards the focus SHALL
move to "Link destination".

#### Scenario: Unlink
- **WHEN** the user activates "Unlink Billing" and the API answers 204
- **THEN** "Billing" leaves the list, and it is an option of the combobox again

#### Scenario: Double click
- **WHEN** the user double-clicks "Unlink Billing"
- **THEN** exactly one DELETE is sent

### Requirement: Link errors
A failed link or unlink SHALL show a toast with the problem's `detail` and the request id, and leave the list as the API reports
it. After a 404 the endpoint, its links and the project's destinations SHALL be requested again, because either of them may be
missing. After no response, the links SHALL be requested again.

#### Scenario: Destination missing
- **WHEN** the PUT answers 404 and the endpoint still exists
- **THEN** a toast shows the detail, and the screen stays with the refreshed list

#### Scenario: No response
- **WHEN** the DELETE fails without a response
- **THEN** a toast is shown and the linked list is requested again

### Requirement: Links refresh other screens
After linking or unlinking, the setup guide's link step and the replay dialog's "linked" mark SHALL use the new links, without
waiting for a cache to expire.

#### Scenario: Back to the guide
- **WHEN** the guide in the Events tab shows the link step, and the user follows it, links a destination and goes back
- **THEN** the guide isn't shown, and the tab says "No events yet"

