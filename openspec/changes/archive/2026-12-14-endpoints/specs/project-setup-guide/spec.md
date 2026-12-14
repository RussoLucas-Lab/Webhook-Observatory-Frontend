## ADDED Requirements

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
