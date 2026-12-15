# project-setup-guide Specification

## Purpose
The four setup steps, how each one is checked and where the guide is shown.
## Requirements
### Requirement: Setup steps
The setup guide SHALL be an ordered list of four steps with a short explanation each: create a project, create an endpoint,
create a destination, link them. Each step SHALL be done, to do, or unknown:
- **Project:** done inside a project, to do in an empty projects list.
- **Endpoint:** done when a loaded endpoint is not revoked. When all loaded endpoints are revoked and there are more pages, it
  SHALL be unknown.
- **Destination:** done when the project has any destination, also a disabled one.
- **Link:** done when one of the checked endpoints has a destination.

The first step that isn't done SHALL be the current one, unless an earlier step is unknown. The state SHALL be given in text
for assistive technology, not only by icon or colour, and the current step SHALL be marked as such. A step whose check is
loading or failed SHALL be unknown, without an error message.

#### Scenario: New project
- **WHEN** a project has no endpoints and no destinations
- **THEN** the project step is done, the endpoint step is the current one, and the other two are to do

#### Scenario: Only a revoked endpoint
- **WHEN** the project's only endpoint is revoked
- **THEN** the endpoint step is not done

#### Scenario: Failed check
- **WHEN** the destinations request fails while the guide is shown in the Endpoints tab
- **THEN** the destination step has no done mark, and the guide shows no error

### Requirement: Where the guide is shown
The guide SHALL be shown only inside empty states:
- the projects list without projects, with a "Create project" button in the current step that opens the New project dialog
- the Endpoints tab without endpoints, and the Destinations tab without destinations
- the Events tab without events, when a step is not done

When every step is done, the empty Events tab SHALL show the Events list's "No events yet" instead.

#### Scenario: First run
- **WHEN** a connected user opens `/projects` on a new instance and activates "Create project"
- **THEN** the New project dialog opens

#### Scenario: Endpoints without destinations
- **WHEN** the project has endpoints and no destinations
- **THEN** the Endpoints tab shows only its table, and the Destinations tab shows the guide with the destination step as the
  current one

#### Scenario: Setup complete, no events
- **WHEN** the project has a linked endpoint and no events
- **THEN** the Events tab shows "No events yet" without the guide

### Requirement: Link check
The link step SHALL be checked only in the Events tab, when it has no events and the endpoint and destination steps are done,
with `GET /api/v1/endpoints/<id>/destinations` for at most the 5 newest loaded endpoints that are not revoked. If none of them has a
destination and the project has more such endpoints or more pages, the step SHALL be unknown.

#### Scenario: Not linked
- **WHEN** the project has one active endpoint and one destination, not linked, and no events
- **THEN** the Events tab shows the guide with the link step as the current one

#### Scenario: Events exist
- **WHEN** the project has events
- **THEN** no request for linked destinations is sent

### Requirement: Endpoint and link step actions
Inside a project, the endpoint and link steps SHALL have an action in the app while they are the current step:
- **Endpoint:** a "Create endpoint" button that opens the New endpoint dialog, in whichever tab the guide is shown.
- **Link:** a link to the screen of an endpoint, with its name in the text. It SHALL be the newest active endpoint among the
  checked ones or, if none is active, the newest that isn't revoked.

After the endpoint is created, the guide, if it is still shown, SHALL move to the next step without reloading the page.

#### Scenario: Create from the Events tab
- **WHEN** a new project's Events tab shows the guide, and the user creates an endpoint with "Create endpoint" and closes the
  one-time dialog
- **THEN** the Events tab is still selected, the endpoint step is done, and the destination step is the current one

#### Scenario: Go and link
- **WHEN** the link step is the current one, the newest endpoint is disabled, and the next one, "orders", is active
- **THEN** the step has a link with the name "orders" that leads to `/endpoints/<id of orders>`

#### Scenario: Other steps
- **WHEN** the endpoint step is done or unknown
- **THEN** the guide has no "Create endpoint" button

### Requirement: Destination step action
Inside a project, while the destination step is the current one, it SHALL have a "Create destination" button that opens the New
destination dialog, in whichever tab the guide is shown. After the destination is created, the guide, if it is still shown, SHALL
move to the next step without reloading the page. The guide SHALL NOT show an API request for any step.

#### Scenario: Create from the Events tab
- **WHEN** a project has an endpoint and no destinations, its Events tab shows the guide, and the user creates a destination with
  "Create destination"
- **THEN** the Events tab is still selected, the destination step is done, and the link step is the current one

#### Scenario: Not the current step
- **WHEN** the project has neither endpoints nor destinations, and the Destinations tab is shown
- **THEN** the guide has no "Create destination" button, and "New destination" is available at the right of the tabs

#### Scenario: No API requests
- **WHEN** the guide is shown with any step as the current one
- **THEN** it shows no API request and no "Copy API request" button

