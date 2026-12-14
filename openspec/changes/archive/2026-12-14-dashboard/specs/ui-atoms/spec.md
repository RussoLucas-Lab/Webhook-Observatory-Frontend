## MODIFIED Requirements

### Requirement: Layout atoms
`SectionCard` SHALL render a bordered card with a raised header (title, optional actions) and body. `MetaGrid`
SHALL render label/value pairs in a grid separated by 1 px token-coloured gaps, labels in the uppercase label
style. `SegmentedControl` SHALL be a single-select group built on the shadcn toggle group with an accessible name,
arrow-key navigation, the selected option on the selected surface, and SHALL NOT allow deselecting to an empty
value. An option MAY be disabled: it SHALL stay visible, SHALL NOT be selectable or reachable with the arrow keys, and
its reason SHALL be available to pointer users and as the group's accessible description.

#### Scenario: Segmented selection
- **WHEN** the user moves to "7d" with the arrow keys and activates it in a `1h / 24h / 7d` control
- **THEN** `onValueChange("7d")` is called

#### Scenario: No empty value
- **WHEN** the user activates the already selected option
- **THEN** `onValueChange` is not called with an empty value

#### Scenario: Disabled option
- **WHEN** an `Hour / Day` control has Day disabled with a reason and the user clicks Day
- **THEN** `onValueChange` is not called, and the group's accessible description has the reason
