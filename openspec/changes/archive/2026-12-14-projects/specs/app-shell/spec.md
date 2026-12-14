## MODIFIED Requirements

### Requirement: Breadcrumbs
The top bar SHALL show breadcrumbs derived from route metadata: "Observatory / <Section>" for list routes and
"<Section> / <short id>" for detail routes (the short id in monospace), with every non-final crumb a link. On
`/projects/:id` the last crumb SHALL be the project's name, in the ordinary font and truncated when long, as soon as the
project is loaded, and the short id until then or when it can't be loaded. The breadcrumbs SHALL NOT send requests of their
own. Later phases MAY replace the id crumb of other routes with a resolved name.

#### Scenario: Detail crumb
- **WHEN** the user is on `/events/8f3a2c1d-0000-4000-8000-000000000000`
- **THEN** the breadcrumbs read "Events / 8f3a2c1d" and "Events" links to `/events`

#### Scenario: Project crumb
- **WHEN** the user is on `/projects/<id>` and the project "shop-prod" has loaded
- **THEN** the breadcrumbs read "Projects / shop-prod" and "Projects" links to `/projects`

#### Scenario: Project not loaded
- **WHEN** the project's request is pending or answers 404
- **THEN** the last crumb is the first 8 characters of the id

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
