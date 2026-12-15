## ADDED Requirements

### Requirement: Types include the demo routes
`openapi.json` SHALL be generated from a backend running with `DEMO_MODE=true`, so that `src/api/schema.ts` has the types of
`POST /demo/webhooks`. `README.md` SHALL say so next to the backend commit.

#### Scenario: Demo types available
- **WHEN** a developer looks for `DemoWebhookCreate` in `src/api/schema.ts`
- **THEN** it is there, and the demo code uses it instead of a hand-written type

#### Scenario: README explains the mode
- **WHEN** a developer reads how to regenerate the types
- **THEN** the instructions say that the backend needs `DEMO_MODE=true`
