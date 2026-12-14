## MODIFIED Requirements

### Requirement: Delivery row navigation
Each delivery row SHALL be one keyboard-reachable control with a visible focus ring, labelled with the destination and
status. Activating it SHALL open that delivery in the delivery side sheet over the event detail, which stays mounted
with its tab and scroll position. The panel SHALL take the open behaviour as a callback and SHALL NOT know about the
sheet.

#### Scenario: Open a delivery
- **WHEN** the user focuses the first delivery row and presses Enter
- **THEN** the sheet opens with delivery `d1000001-0000-4000-8000-000000000001`, the path is still `/events/<event id>`,
  and the URL has `delivery=d1000001-0000-4000-8000-000000000001`
