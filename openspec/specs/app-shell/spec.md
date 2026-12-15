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
`/projects/:id`, `/endpoints/:id`, `/destinations/:id` → Projects). A "Foundations" link SHALL appear at the bottom
only in development builds. The sidebar SHALL be collapsible to an icon rail with a labelled toggle button and a
keyboard shortcut, with tooltips on icons when collapsed, and SHALL remember its state.

#### Scenario: Order and active item
- **WHEN** the user is on `/endpoints/123`
- **THEN** the nav lists Events, Deliveries, Dashboard, Projects in that order and Projects is active

#### Scenario: Collapse
- **WHEN** the user activates the collapse toggle
- **THEN** only icons are shown and each icon still has an accessible name

#### Scenario: Foundations hidden in production
- **WHEN** the app is built for production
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
While the connectivity flag is unreachable, the shell SHALL show a non-blocking warning banner above the content:
"API unreachable" with text explaining it may be down, blocked by CORS, or failing with a server error. It SHALL
disappear automatically once the flag clears and SHALL NOT block navigation.

#### Scenario: Banner lifecycle
- **WHEN** a query fails with `NetworkError` and then a health poll succeeds
- **THEN** the banner appears and then disappears without user action

### Requirement: Toast host
The app SHALL mount the shadcn `Toaster` (sonner) once, themed with the project tokens, so features can show toasts.

#### Scenario: Toast visible
- **WHEN** a feature calls the error toast helper
- **THEN** a toast appears and is announced to assistive technology

