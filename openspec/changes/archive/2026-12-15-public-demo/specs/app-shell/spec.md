## ADDED Requirements

### Requirement: Recovery after an outage
When the connectivity flag goes from unreachable to reachable, the active queries that are in an error state SHALL be requested again.
Queries with data and inactive queries SHALL NOT be requested because of it.

#### Scenario: Screen without polling
- **WHEN** Projects shows "Could not load projects" because the API was down, and a health poll then succeeds
- **THEN** the list is requested again and shown without activating "Retry"

### Requirement: Top bar on narrow windows
Below 768 px the top bar SHALL fit the window without horizontal scrolling, down to 360 px. The health state SHALL be shown as its dot,
the Live toggle without its update time, "Send demo webhook" as its icon, and the breadcrumb on one line, cut with an ellipsis.
Everything without visible text SHALL keep its name or text for assistive technology.

#### Scenario: Phone in a demo session
- **WHEN** an event is open in a demo session and the window is 360 px wide
- **THEN** the sidebar button, "Read-only", the demo button, Live and Settings are all visible, and the top bar is one line high

#### Scenario: Names are kept
- **WHEN** a screen reader reads the top bar at 360 px
- **THEN** it finds a button named "Send demo webhook" and the health text "API ok"

## MODIFIED Requirements

### Requirement: Global unreachable banner
While the connectivity flag is unreachable, the shell SHALL show a non-blocking warning banner above the content: "API unreachable" with
text explaining it may be down, blocked by CORS, or failing with a server error. In a demo session it SHALL say "The demo server is
waking up" instead, and that it takes about a minute, and the health indicator SHALL read "Waking up". The banner SHALL disappear
automatically once the flag clears and SHALL NOT block navigation.

#### Scenario: Banner lifecycle
- **WHEN** a query fails with `NetworkError` and then a health poll succeeds
- **THEN** the banner appears and then disappears without user action

#### Scenario: Demo server asleep
- **WHEN** a visitor comes back to a demo tab and the requests fail with `NetworkError`
- **THEN** the banner says "The demo server is waking up", and "API unreachable" isn't shown anywhere
