## ADDED Requirements

### Requirement: Error screen
When a screen fails to load or throws while rendering, the app SHALL show its own error screen instead of the router's default:
- the heading "This screen couldn't be shown", and a text saying that the app may have been updated or hit an error
- the error's message in monospace, when there is one
- "Reload", which reloads the page, and "Go to Events"

An error in a screen SHALL keep the sidebar and the top bar usable, and navigating SHALL leave the error screen. An error in the
shell or in Connect SHALL show the same content alone. The app SHALL NOT reload by itself.

#### Scenario: Screen throws
- **WHEN** the Events screen throws while rendering
- **THEN** the error screen is shown inside the shell, and activating "Projects" in the sidebar shows the projects

#### Scenario: Screen file is gone
- **WHEN** the file of a screen can't be loaded because a new version was deployed
- **THEN** the error screen is shown inside the shell, and "Reload" reloads the page

#### Scenario: Shell throws
- **WHEN** the shell itself throws
- **THEN** the error screen is shown without the sidebar

### Requirement: Document titles
The document title SHALL name the screen:
- lists and the dashboard: `<Section> · Webhook Observatory`
- details with a name, once it is known: `<name> · Webhook Observatory`
- other details, and those whose name isn't known: `<short id> · <Section> · Webhook Observatory`
- `Connect · Webhook Observatory` and `Page not found · Webhook Observatory`

It SHALL NOT send requests of its own, and opening the delivery sheet SHALL NOT change it.

#### Scenario: List and detail
- **WHEN** the user goes from `/events` to `/events/8f3a2c1d-0000-4000-8000-000000000000`
- **THEN** the title changes from "Events · Webhook Observatory" to "8f3a2c1d · Events · Webhook Observatory"

#### Scenario: Named resource
- **WHEN** the destination "Billing" has loaded on its screen
- **THEN** the title is "Billing · Webhook Observatory"

### Requirement: Focus and scroll on navigation
When the path changes inside the shell, the focus SHALL move to the main content area, which SHALL be labelled with the screen's
name, unless the new screen has already taken the focus. The first load, and changes of only the query (filters, tabs, the delivery
sheet), SHALL NOT move the focus to the main area or change the scroll.

A screen opened by following a link SHALL start at the top. Back and Forward SHALL restore the scroll position the screen had.

#### Scenario: Open an event
- **WHEN** the user opens an event from a list scrolled down
- **THEN** the event's screen starts at the top, and the main area has the focus

#### Scenario: Back to the list
- **WHEN** the user then goes back and the list's data is still cached
- **THEN** the list is at the scroll position it had

#### Scenario: Filter
- **WHEN** the user adds a filter on `/events`
- **THEN** the focus isn't moved to the main area

### Requirement: Skip link
The first focusable element of the shell SHALL be a "Skip to content" link, visible only while it has the focus. Activating it
SHALL move the focus to the main content area.

#### Scenario: Skip the navigation
- **WHEN** the user presses Tab on a freshly loaded screen, and then Enter
- **THEN** the link is visible after Tab, and the main area has the focus after Enter

### Requirement: A heading on every screen
Every screen SHALL have one level 1 heading once it has finished loading, also when it shows "not found", an invalid id, an error
or "Page not found". Those states inside a block, a card or the delivery sheet SHALL NOT add a level 1 heading.

#### Scenario: Not found
- **WHEN** an event answers 404 on its screen
- **THEN** "Event not found" is the level 1 heading

#### Scenario: Error in a block
- **WHEN** the recent events of an endpoint fail
- **THEN** the endpoint's name is still the only level 1 heading

### Requirement: Fixed name of the Live toggle
The accessible name of the Live toggle SHALL be "Live", whatever the text next to it says.

#### Scenario: Time passes
- **WHEN** the visible text changes from "updated 3s ago" to "updated 4s ago"
- **THEN** the button's accessible name is still "Live"

### Requirement: Narrow window navigation
Where the sidebar is shown as a sheet over the content (below 768 px), activating a navigation item SHALL close it.

#### Scenario: Choose a screen
- **WHEN** the window is 640 px wide, the sidebar is open and the user activates "Deliveries"
- **THEN** the sidebar closes and the Deliveries screen is shown
