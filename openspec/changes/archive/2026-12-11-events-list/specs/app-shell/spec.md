## MODIFIED Requirements

### Requirement: Shell layout
The shell SHALL render a left sidebar and a main column with a top bar and a scrollable content area, using design
tokens only (no hard-coded hex), following the prototype's dimensions (sidebar about 196 px, top bar 44 px).

#### Scenario: Content inside the shell
- **WHEN** a connected user opens `/events`
- **THEN** the sidebar, the top bar and the Events screen (heading "Events") are visible
