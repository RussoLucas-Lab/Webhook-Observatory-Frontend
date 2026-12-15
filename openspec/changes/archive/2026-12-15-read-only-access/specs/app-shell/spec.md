## ADDED Requirements

### Requirement: Read-only label
In a read-only session the top bar SHALL show the label "Read-only", which can take the focus and has the tooltip "This key can look
at everything and change nothing". It SHALL be visible at every window width, and SHALL NOT be shown in an admin session.

#### Scenario: Read-only session
- **WHEN** a user connects with the read-only key
- **THEN** the top bar shows "Read-only" on every screen

#### Scenario: Admin session
- **WHEN** a user connects with the admin key
- **THEN** the label isn't shown
