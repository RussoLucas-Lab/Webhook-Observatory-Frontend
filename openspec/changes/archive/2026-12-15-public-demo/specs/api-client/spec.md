## ADDED Requirements

### Requirement: Wait time of a rejected request
`ApiError` SHALL have `retryAfter`: the value of the `Retry-After` response header when it is a whole number of seconds, and `null`
otherwise. It SHALL NOT make the client repeat the request.

#### Scenario: Seconds
- **WHEN** the API answers 429 with `Retry-After: 40`
- **THEN** the `ApiError` has `retryAfter` 40, and the request isn't repeated automatically

#### Scenario: Missing or not a number
- **WHEN** the header is absent, a date or any other text
- **THEN** `retryAfter` is `null`
