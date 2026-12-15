# app-shell Specification

## Purpose
TBD - created by archiving change api-client-and-shell. Update Purpose after archive.
## Requirements
### Requirement: Route table
The router SHALL define `/connect` outside the shell and, inside the guarded shell layout: `/` (redirect to
`/events`), `/events`, `/events/:id`, `/deliveries`, `/deliveries/:id`, `/dashboard`, `/projects`, `/projects/:id`,
`/endpoints/:id`, `/destinations/:id`, the dev-only `/_foundations`, and a catch-all 404. Every route
SHALL render its own screen, without placeholders for screens that aren't built. Route modules SHALL be lazily loaded.

#### Scenario: Landing
- **WHEN** a connected user opens `/`
- **THEN** they are redirected to `/events`

#### Scenario: Unknown route
- **WHEN** a connected user opens `/nope`
- **THEN** a "Page not found" view renders inside the shell with a link to Events

#### Scenario: Destination route
- **WHEN** a connected user opens `/destinations/<id of "Billing">`
- **THEN** the destination's screen is shown, with the heading "Billing"

### Requirement: Shell layout
The shell SHALL render a left sidebar and a main column with a top bar and a scrollable content area, using design
tokens only (no hard-coded hex), following the prototype's dimensions (sidebar about 196 px, top bar 44 px).

#### Scenario: Content inside the shell
- **WHEN** a connected user opens `/events`
- **THEN** the sidebar, the top bar and the Events screen (heading "Events") are visible

### Requirement: Sidebar navigation
The sidebar SHALL show the product mark and "Observatory", then the nav items in this order: Events, Deliveries,
Dashboard, Projects (decision 1), each with a lucide icon and label, as links. The item whose section contains the
current route SHALL be marked active (`aria-current="page"`), including detail routes (`/events/:id` → Events;
`/projects/:id`, `/endpoints/:id`, `/destinations/:id` → Projects). The sidebar SHALL NOT link to the development-only
Foundations page, which is opened by its URL. The sidebar SHALL be collapsible to an icon rail with a labelled toggle button and a
keyboard shortcut, with tooltips on icons when collapsed, and SHALL remember its state.

#### Scenario: Order and active item
- **WHEN** the user is on `/endpoints/123`
- **THEN** the nav lists Events, Deliveries, Dashboard, Projects in that order and Projects is active

#### Scenario: Collapse
- **WHEN** the user activates the collapse toggle
- **THEN** only icons are shown and each icon still has an accessible name

#### Scenario: No Foundations link
- **WHEN** the app runs in development
- **THEN** the sidebar has no Foundations link

### Requirement: Breadcrumbs
The top bar SHALL show breadcrumbs derived from route metadata: "Observatory / <Section>" for list routes and
"<Section> / <short id>" for detail routes (the short id in monospace), with every non-final crumb a link. On
`/projects/:id` the last crumb SHALL be the project's name, in the ordinary font and truncated when long, as soon as the
project is loaded, and the short id until then or when it can't be loaded.

On `/endpoints/:id`, as soon as the endpoint is loaded, the crumbs SHALL be "<project> / <endpoint's name>", and the project's
crumb SHALL link to `/projects/<project id>`. It SHALL be the project's name, or its short id in monospace while the name isn't
known. Until the endpoint is loaded, or when it can't be, the crumbs SHALL be "Projects / <short id>".

On `/destinations/:id` the crumbs SHALL follow the same rules as for an endpoint, with the destination's name, except that the
project's crumb SHALL link to the project's Destinations tab (`/projects/<project id>?tab=destinations`).

The breadcrumbs SHALL NOT send requests of their own. Later phases MAY replace the id crumb of other routes with a resolved
name.

#### Scenario: Detail crumb
- **WHEN** the user is on `/events/8f3a2c1d-0000-4000-8000-000000000000`
- **THEN** the breadcrumbs read "Events / 8f3a2c1d" and "Events" links to `/events`

#### Scenario: Project crumb
- **WHEN** the user is on `/projects/<id>` and the project "shop-prod" has loaded
- **THEN** the breadcrumbs read "Projects / shop-prod" and "Projects" links to `/projects`

#### Scenario: Project not loaded
- **WHEN** the project's request is pending or answers 404
- **THEN** the last crumb is the first 8 characters of the id

#### Scenario: Endpoint crumbs
- **WHEN** the user is on `/endpoints/<id>`, and the endpoint "orders" and its project "shop-prod" have loaded
- **THEN** the breadcrumbs read "shop-prod / orders" and "shop-prod" links to the project

#### Scenario: Endpoint not loaded
- **WHEN** the endpoint's request is pending or answers 404
- **THEN** the breadcrumbs read "Projects / <first 8 characters of the id>"

#### Scenario: Destination crumbs
- **WHEN** the user is on `/destinations/<id>`, and the destination "Billing" and its project "Payments" have loaded
- **THEN** the breadcrumbs read "Payments / Billing" and "Payments" links to `/projects/<project id>?tab=destinations`

#### Scenario: Destination not loaded
- **WHEN** the destination's request is pending or answers 404
- **THEN** the breadcrumbs read "Projects / <first 8 characters of the id>"

### Requirement: Health indicator
The top bar SHALL show the session health state as a status dot plus text: "API ok", "Database unavailable", "API
unreachable" or "Checking…", with the base URL host in a tooltip. It SHALL NOT show an API version (the API does not
expose one through `/health`).

#### Scenario: Degraded
- **WHEN** the health state is `degraded`
- **THEN** the indicator reads "Database unavailable" with the warning tone

### Requirement: Live mode context
The shell SHALL provide a Live context with:
- `live` (default on) and a toggle
- a way for views to report when their data was last updated
- a refetch interval: a value within 3–5 s when live, `false` when paused

List views SHALL use that interval. Detail views that poll at their own rate (for example the event detail at about
2 s while deliveries are open) SHALL read `live` and SHALL NOT poll while it is off. They MAY report updates as well. Views of
aggregated data (the dashboard's statistics) MAY also poll at their own, slower rate, under the same rule.

Lists of configuration (projects, and a project's endpoints and destinations) are the exception: they SHALL NOT poll. They
SHALL be requested again each time they are opened, and SHALL report their updates.

The top bar SHALL render a Live toggle button (`aria-pressed`) with a pulsing dot when on (respecting reduced motion).
Next to it, the text SHALL be:
- "updated Ns ago" from the latest report
- "paused" when Live is off
- nothing when no view has reported

#### Scenario: Toggle off
- **WHEN** the user turns Live off
- **THEN** the button has `aria-pressed="false"`, shows "paused", and consumers receive `false` as refetch interval

#### Scenario: Updated ago
- **WHEN** a list reported an update 7 seconds ago and Live is on
- **THEN** the toggle shows "updated 7s ago"

#### Scenario: Detail view follows the toggle
- **WHEN** the event detail is polling an open delivery and the user turns Live off
- **THEN** the detail stops polling, and when Live is turned on again polling resumes and new reports update "updated Ns ago"

#### Scenario: Statistics follow the toggle
- **WHEN** the dashboard is polling its statistics and the user turns Live off
- **THEN** the statistics stop polling, and when Live is turned on again polling resumes

#### Scenario: Configuration lists do not poll
- **WHEN** Live is on and the user stays on `/projects`
- **THEN** the projects are requested once, and the toggle shows the growing age of that update

### Requirement: Settings menu with Disconnect
The top bar SHALL have a settings menu button (labelled) opening a dropdown that shows the connected base URL in
monospace and a "Disconnect" item. Disconnect SHALL clear the session (reason `disconnected`) and go to `/connect`.

#### Scenario: Disconnect from menu
- **WHEN** the user opens the settings menu and chooses Disconnect
- **THEN** they land on `/connect` without the "Session key rejected" banner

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

### Requirement: Toast host
The app SHALL mount the shadcn `Toaster` (sonner) once, themed with the project tokens, so features can show toasts.

#### Scenario: Toast visible
- **WHEN** a feature calls the error toast helper
- **THEN** a toast appears and is announced to assistive technology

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

### Requirement: Read-only label
In a read-only session the top bar SHALL show the label "Read-only", which can take the focus and has the tooltip "This key can look
at everything and change nothing". It SHALL be visible at every window width, and SHALL NOT be shown in an admin session.

#### Scenario: Read-only session
- **WHEN** a user connects with the read-only key
- **THEN** the top bar shows "Read-only" on every screen

#### Scenario: Admin session
- **WHEN** a user connects with the admin key
- **THEN** the label isn't shown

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

