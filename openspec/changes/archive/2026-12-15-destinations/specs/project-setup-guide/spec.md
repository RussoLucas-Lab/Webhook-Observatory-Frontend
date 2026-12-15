## ADDED Requirements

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
