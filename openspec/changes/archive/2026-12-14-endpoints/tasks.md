## 1. Groundwork

- [x] 1.1 Add `switch` with the shadcn CLI: don't overwrite other components, import `cn` from `@/lib/utils`, uninstall the `cn`
  package if the CLI added it. `package.json` and the lockfile must end unchanged
- [x] 1.2 Move the shared parts of P8 (D1): `src/api/submit-error.ts` (generic over the fields),
  `src/components/common/FormErrors.tsx`, `RowLink` and `table-classes.ts`. The existing P8 tests pass with no change other
  than import paths
- [x] 1.3 `CopyButton`: optional `onResult("copied" | "failed")`, with a test
- [x] 1.4 `query-keys.ts`: `events.latest(params)` under `events.lists()`, with a test
- [x] 1.5 `src/test/fixtures.ts`: the create response (token and `ingest_url`), and the endpoints of EXPLORE §12 if any is missing

## 2. Pure logic

- [x] 2.1 `endpoint-form.ts` (D4, D11): schemas for the create, signature and deduplication forms, `toEndpointCreate`,
  `toEndpointPatch`, and a patch type where `name`, `status` and `signature_header` can't be `null`
- [x] 2.2 Tests of the rules: name of 120 and 121 code points, header alphabet and length, pasted spaces, equal headers with
  another case (also without a secret), secret of 255 and 256, control characters, spaces kept
- [x] 2.3 Tests of `toEndpointPatch`: each field alone, nothing changed, an empty secret never sent, event id header to `null`,
  an already empty one not sent, a header that changes only its case
- [x] 2.4 `curl-example.ts` (D8) with tests: unsigned, signed without the real secret, a header with `'`, `` ` `` and `$`

## 3. Data hooks

- [x] 3.1 `use-endpoints.ts`: `useEndpoint` (no request for an invalid id) and `useEndpointRecentEvents` (D17)
- [x] 3.2 `useCreateEndpoint` (D2): hands over the token from inside `mutationFn`, returns the rest, `gcTime: 0`, writes the detail
  and invalidates `projects.endpoints(id)`, also after no response
- [x] 3.3 `useUpdateEndpoint` and `useRevokeEndpoint` (D11, D19): cancel the running GET, write with `exact`, invalidate, and the
  common handling of 409
- [x] 3.4 `useLinkDestination` and `useUnlinkDestination` (D15): invalidate the linked list, and the refetches of D19
- [x] 3.5 Tests with `stubFetch`:
  - the token isn't in the query cache or the mutation cache after the answer arrives, at any step
  - the secret leaves the mutation cache once settled, with success and with a 422
  - a GET that was running during the PATCH doesn't bring the old values back
  - a PATCH doesn't refetch the linked destinations nor the project's destinations

## 4. Create and one-time dialog

- [x] 4.1 `NewEndpointDialog.tsx` (D4, D5): fields with help text, Show / Hide, in-flight lock, closing rules, errors
- [x] 4.2 `OneTimeUrlDialog.tsx` (D6): warning, URL, token and example with copy buttons, message of a failed copy, focus, Escape
- [x] 4.3 `NewEndpoint.tsx` (D3, D7): state of both dialogs, focus handover, `useBlocker` and `beforeunload`
- [x] 4.4 `ProjectTabs.tsx`: "New endpoint" at the right on the Endpoints tab, and `onCreateEndpoint` for the three tabs
- [x] 4.5 Tests of the form: request body, double click sends one POST, 422 on a field and without one, 500 with the request id, no
  response, cancel empties the secret
- [x] 4.6 Tests of the one-time dialog, with `renderApp`:
  - Escape, a click outside, Back, and a second Enter don't close it; "I've copied it" does, and then Back works
  - each copy button, and a failed copy with its visible message
  - the token isn't in either cache, in web storage or in the address while it is open, nor in the page after closing
  - `beforeunload` is prevented only while it applies
  - it survives the guide being replaced by the table, and the focus ends on the opener or the tab
  - a 401 to the POST ends on Connect

## 5. Setup guide

- [x] 5.1 `SetupGuide.tsx` and `use-setup-progress.ts` (D20): the endpoint and link actions, and no API request except the
  destination's
- [x] 5.2 Update the P8 tests that expected the API requests and no buttons, and add: "Create endpoint" from each tab, the guide
  moving to the next step, the link choosing an active endpoint, no "New destination" anywhere

## 6. Endpoint detail

- [x] 6.1 `EndpointDetailPage.tsx` (D9): invalid id, 404, error, skeleton, keyed by id, loading the project if it isn't cached
- [x] 6.2 `EndpointHeader.tsx` (D12): badge, switch, banner of a disabled endpoint
- [x] 6.3 `IngestUrlCard.tsx` (D10)
- [x] 6.4 `SignatureCard.tsx` and `SignatureDialog.tsx` (D13), with the confirmation to remove
- [x] 6.5 `DedupCard.tsx` and `DedupDialog.tsx` (D14)
- [x] 6.6 `DestinationCombobox.tsx` (D16): filter, keyboard, and its texts for every state
- [x] 6.7 `LinkedDestinations.tsx` (D15): chips, unlink, focus, states
- [x] 6.8 `RecentEvents.tsx` (D17): compact table, polling, states, "All events", `reportUpdated`
- [x] 6.9 `RevokeDialog.tsx` and the revoked state (D18)
- [x] 6.10 `handle.ts` and `Breadcrumbs.tsx` (D21), without requests of their own
- [x] 6.11 Router: lazy load the page on `endpoints/:id`, remove `EndpointDetailScreen`, and adapt the shell test that opens that
  route

## 7. Detail tests

- [x] 7.1 Not found, malformed id and server error, with no requests for links or events
- [x] 7.2 Switch: body, pending state with `heldResponse` (not `delayMs`), failure, banner
- [x] 7.3 Signature: set, only the header, remove, nothing changed, field error, no response. Deduplication: on, off, equal headers
- [x] 7.4 Links: list, link with the keyboard, options without the linked ones, every empty text, unlink, double click, 404, no
  response
- [x] 7.5 Recent events: request, Live on and off, empty, error in its block only, link to `/events?endpoint_id=<id>`
- [x] 7.6 Revoke: wrong name, another case, Enter, one POST, blank name, no response, focus, the read-only state of "legacy"
- [x] 7.7 409 from the switch, a dialog, a link and an unlink: toast, refetch and read-only screen
- [x] 7.8 After a change: the project's table and the Endpoint filter of `/events` are up to date, and the guide's link step is
  done. The Radix Select of that filter needs to be opened with the keyboard and a `scrollIntoView` stub
- [x] 7.9 Breadcrumb: pending, 404, with and without the cached project. Wait for the page's heading, not for a link with the
  name: the last crumb also has `role="link"`

## 8. Verify

- [x] 8.1 `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` pass. Format only the files this change touches,
  and check them with `prettier --check --end-of-line auto`
- [x] 8.2 Compare with the prototype's "Endpoint detail", the one-time dialog and the revoke dialog at 1280 px and 1100 px. Check
  the keyboard paths of every dialog, the combobox and the switch
- [x] 8.3 Manual check against the running backend:
  - create an endpoint with and without a secret, and run both `curl` examples: the event appears in "Recent events"
  - reload and go Back while the one-time dialog is open
  - open the app through a plain HTTP address that isn't localhost, and copy the URL by hand
  - send the same event id twice, and a webhook to a disabled and to a revoked endpoint
  - link and unlink a destination created through the API, and check which events get deliveries
  - revoke in a second tab, and then change something in the first
  - stop the API during a create
- [x] 8.4 `docs/ROADMAP.md`: mark P9 as done, and note in P10 that it removes the `project-resources` requirement "Creating
  endpoints and destinations through the API" and reuses the shared form helpers
