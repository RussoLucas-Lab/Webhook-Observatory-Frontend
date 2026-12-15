# api-client Specification

## Purpose
TBD - created by archiving change api-client-and-shell. Update Purpose after archive.
## Requirements
### Requirement: Typed request function
`src/api/client.ts` SHALL expose a request function that takes an HTTP method, a path, optional query params, an
optional JSON body, an optional `AbortSignal` and an optional response mode (`json` default, `blob`), and returns
the parsed body typed with the generated `src/api/schema.ts` types. The URL SHALL be the session base URL (without
trailing slash) followed by the path. Paths SHALL start with `/` and SHALL NOT end with `/`; a path that violates
this SHALL throw a programming error before any request is sent.

#### Scenario: URL composition
- **WHEN** the session base URL is `http://localhost:8000/` and the path is `/api/v1/projects`
- **THEN** the request goes to `http://localhost:8000/api/v1/projects`

#### Scenario: Trailing slash rejected
- **WHEN** code calls the client with path `/api/v1/projects/`
- **THEN** the call throws without calling `fetch`

#### Scenario: Empty response
- **WHEN** the API answers `204 No Content`
- **THEN** the request resolves to `undefined`

#### Scenario: Blob response
- **WHEN** the client is called with response mode `blob` and the API answers 200
- **THEN** the request resolves to a `Blob` with the response's content type

### Requirement: Auth and content headers
Every request to a path under `/api/v1/` SHALL send `Authorization: Bearer <key>` using the current session key (or
explicit credentials passed by the caller, used by Connect validation). Requests to `/health` SHALL NOT send the
`Authorization` header. Requests SHALL send `Accept: application/json`, and requests with a body SHALL send
`Content-Type: application/json` with the body JSON-encoded.

#### Scenario: Bearer header on admin routes
- **WHEN** the session key is `k-123` and the client calls `GET /api/v1/projects`
- **THEN** the request carries `Authorization: Bearer k-123` and `Accept: application/json`

#### Scenario: Public health
- **WHEN** the client calls `GET /health`
- **THEN** the request has no `Authorization` header

#### Scenario: JSON body
- **WHEN** the client sends `POST /api/v1/projects` with body `{ "name": "shop" }`
- **THEN** the request carries `Content-Type: application/json` and the JSON string as body

### Requirement: Query parameter encoding
Query params SHALL be serialised with `URLSearchParams`; `undefined` and `null` values SHALL be omitted, arrays SHALL
repeat the key, and reserved characters such as `+` in timestamp offsets SHALL be percent-encoded (`%2B`).

#### Scenario: Offset timestamp
- **WHEN** the query is `{ from: "2026-12-10T00:00:00+01:00", cursor: undefined, limit: 50 }`
- **THEN** the query string is `from=2026-12-10T00%3A00%3A00%2B01%3A00&limit=50`

### Requirement: Request ID capture
The client SHALL read `X-Request-ID` from every response and attach it to any `ApiError` it raises. When the header is
absent the request id SHALL be `null`.

#### Scenario: Request id on error
- **WHEN** the API answers 404 with header `X-Request-ID: req-abc`
- **THEN** the thrown `ApiError` has `requestId === "req-abc"`

### Requirement: Network errors are distinct from HTTP errors
When `fetch` rejects without a response (other than an abort), the client SHALL throw a `NetworkError`, which is not an
`ApiError` and has no status. Aborted requests SHALL rethrow the abort error unchanged. Any received response with a
non-2xx status SHALL produce an `ApiError`.

#### Scenario: Fetch rejects
- **WHEN** `fetch` rejects with a `TypeError` ("Failed to fetch")
- **THEN** the client throws a `NetworkError` and `isNetworkError(err)` is true

#### Scenario: Abort
- **WHEN** the caller's signal aborts the request
- **THEN** the client rethrows the `AbortError` and does not raise a `NetworkError`

#### Scenario: 500 with a response
- **WHEN** the API answers 500 with a problem body
- **THEN** the client throws an `ApiError` with `status === 500`

### Requirement: Problem parsing into ApiError
`src/api/problem.ts` SHALL parse error bodies with the generated `ProblemDetail` and `ValidationProblemDetail` types
into an `ApiError` with `status`, `title`, `detail`, `instance`, `requestId` and `fieldErrors` (an array of
`{ location, path, message }` from `errors[]`, empty when absent). A non-problem or unparsable body SHALL still produce
an `ApiError` with the HTTP status, the status text as title and a generic detail. Code SHALL branch on `status` only,
never on message text.

#### Scenario: ProblemDetail
- **WHEN** the API answers 409 `application/problem+json` with `detail: "Delivery cannot be cancelled."`
- **THEN** the `ApiError` has `status 409`, that `detail` and empty `fieldErrors`

#### Scenario: ValidationProblemDetail
- **WHEN** the API answers 422 with `errors: [{ loc: ["body","auth_header","name"], msg: "Field required" }]`
- **THEN** `fieldErrors` contains `{ location: "body", path: ["auth_header","name"], message: "Field required" }`

#### Scenario: Non-JSON error body
- **WHEN** the API answers 400 with `text/plain` body "Disallowed CORS origin"
- **THEN** an `ApiError` with `status 400` is thrown and no parsing exception escapes

### Requirement: Field error mapping
`problem.ts` SHALL provide a helper that maps `fieldErrors` onto form field names: `body` locations map to the
remaining path joined with `.` (e.g. `auth_header.name`); `query` and `path` locations map to their parameter name; an
optional rename map lets a form rename API fields. Errors that match no known form field SHALL be returned separately
so the form can show them, together with the `detail`, as a form-level message.

#### Scenario: Body field
- **WHEN** a 422 has `loc ["body","url"]` and the form has a `url` field
- **THEN** the helper reports `{ url: "<msg>" }` and no unmatched errors

#### Scenario: Unmatched error
- **WHEN** a 422 has `loc ["path","destination_id"]` and the form has no such field
- **THEN** the helper returns it in the unmatched list so the form shows it with the `detail`

### Requirement: Query keys factory
`src/api/query-keys.ts` SHALL define hierarchical, `as const` query keys for every resource used by the app
(health, projects, endpoints, destinations, events, deliveries, stats), so features invalidate by prefix and never
build keys by hand.

#### Scenario: Prefix invalidation
- **WHEN** code invalidates `queryKeys.projects.all`
- **THEN** both the project list and every project detail query are invalidated

### Requirement: Retry policy
Queries SHALL NOT retry `ApiError`s with a 4xx status; they SHALL retry `NetworkError`s and 5xx errors at most twice.
Mutations SHALL never retry (replay is not idempotent).

#### Scenario: No retry on 404
- **WHEN** a query fails with `ApiError` status 404
- **THEN** the query function is called exactly once

#### Scenario: Mutation not retried
- **WHEN** a mutation fails with a `NetworkError`
- **THEN** the mutation function is called exactly once

### Requirement: Global 401 handling
Any query or mutation that fails with `ApiError` status 401 SHALL clear the stored session with reason `rejected`,
clear the query cache, and send the user to `/connect`, which shows "Session key rejected". Requests that opt out via
`meta` (Connect validation) SHALL be excluded.

#### Scenario: Key revoked mid-session
- **WHEN** the user is on `/events` and a query receives 401
- **THEN** the stored key is removed from both storages, the user lands on `/connect` and sees "Session key rejected"

### Requirement: Global connectivity state
The app SHALL keep a connectivity flag: any `NetworkError` from a query or mutation (including health) SHALL mark the
API as unreachable, and any HTTP response, successful or an `ApiError` (4xx/5xx), SHALL mark it reachable again,
since receiving a response proves the API is reachable.

#### Scenario: Recovery
- **WHEN** a query fails with `NetworkError` and a later health poll succeeds
- **THEN** the flag goes unreachable, then reachable

#### Scenario: Error response clears the flag
- **WHEN** the flag is unreachable and a later request returns an `ApiError` (e.g. a 404 or 500)
- **THEN** the flag goes reachable

### Requirement: Error toasts with Request ID
Mutation errors SHALL show an error toast (via `sonner`) with the problem `detail` (or a network message) and, when
present, the request id in monospace with a copy button. A mutation MAY opt out via `meta` when it renders the error
inline (e.g. forms with field errors). 401 errors SHALL NOT toast. Query errors SHALL NOT toast; data views render
`ErrorState` instead.

#### Scenario: Conflict toast
- **WHEN** a mutation fails with 409 and request id `req-9`
- **THEN** a toast shows the `detail` and `req-9` with a copy button

#### Scenario: Opt-out
- **WHEN** a mutation with `meta.errorToast === false` fails with 422
- **THEN** no toast is shown

### Requirement: Wait time of a rejected request
`ApiError` SHALL have `retryAfter`: the value of the `Retry-After` response header when it is a whole number of seconds, and `null`
otherwise. It SHALL NOT make the client repeat the request.

#### Scenario: Seconds
- **WHEN** the API answers 429 with `Retry-After: 40`
- **THEN** the `ApiError` has `retryAfter` 40, and the request isn't repeated automatically

#### Scenario: Missing or not a number
- **WHEN** the header is absent, a date or any other text
- **THEN** `retryAfter` is `null`

