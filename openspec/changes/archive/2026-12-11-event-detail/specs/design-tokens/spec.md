## ADDED Requirements

### Requirement: JSON syntax tokens
The token set SHALL include a JSON syntax group, exposed as Tailwind colours (for example `text-syntax-string`):
- `--wo-syntax-key`, an alias of the link token
- `--wo-syntax-string`, the prototype's green `#7fd1a8`
- `--wo-syntax-number`, the prototype's amber, defined as its own token even when it shares the retry hue
- `--wo-syntax-boolean`, the prototype's violet `#c792ea`
- `--wo-syntax-null`, an alias of the faint text token
- `--wo-syntax-punctuation`, an alias of the secondary text token
- `--wo-syntax-line-number`, an alias of the fainter text token

New hex values SHALL appear only in the token layer. Components SHALL use the syntax tokens, never status tokens, for
code colouring.

#### Scenario: Syntax tokens defined
- **WHEN** the token file is inspected
- **THEN** `--wo-syntax-string` is `#7fd1a8`, `--wo-syntax-boolean` is `#c792ea`, and `--wo-syntax-key` references the link token

#### Scenario: Guard still passes
- **WHEN** `npm run test` runs after the syntax tokens are added
- **THEN** the no-hex guard finds no hex literal in `src/**/*.{ts,tsx}`
