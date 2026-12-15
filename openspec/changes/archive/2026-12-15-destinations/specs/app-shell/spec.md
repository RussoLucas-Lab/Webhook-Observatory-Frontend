## MODIFIED Requirements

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
