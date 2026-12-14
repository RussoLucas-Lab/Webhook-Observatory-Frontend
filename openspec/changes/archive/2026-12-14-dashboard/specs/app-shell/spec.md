## MODIFIED Requirements

### Requirement: Live mode context
The shell SHALL provide a Live context with:
- `live` (default on) and a toggle
- a way for views to report when their data was last updated
- a refetch interval: a value within 3–5 s when live, `false` when paused

List views SHALL use that interval. Detail views that poll at their own rate (for example the event detail at about
2 s while deliveries are open) SHALL read `live` and SHALL NOT poll while it is off. They MAY report updates as well. Views of
aggregated data (the dashboard's statistics) MAY also poll at their own, slower rate, under the same rule.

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
