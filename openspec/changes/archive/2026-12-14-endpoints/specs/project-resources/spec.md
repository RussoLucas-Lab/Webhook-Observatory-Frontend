## MODIFIED Requirements

### Requirement: Creating endpoints and destinations through the API
Creating a destination SHALL be the only step of the setup that is done through the API, until the change that builds that action
adds it. Meanwhile, the project's screen SHALL NOT show a button to create destinations, not even a disabled one. When the
destination step is the setup guide's current one, it SHALL say that it is done through the API, and SHALL show
`POST /api/v1/projects/<id>/destinations` with a copy button. The guide SHALL NOT show an API request for any other step.

#### Scenario: No dead buttons
- **WHEN** a project without endpoints and destinations is shown
- **THEN** there is no "New destination" button on any tab

#### Scenario: Request for the current step
- **WHEN** the project has an endpoint and no destinations, and the Destinations tab is shown
- **THEN** the guide shows `POST /api/v1/projects/<id>/destinations` with the project's real id and a copy button

#### Scenario: Endpoint and link steps
- **WHEN** the current step is creating an endpoint or linking
- **THEN** the guide shows no API request
