## 1. Groundwork

- [x] 1.1 Move the parts that P9 and P10 share (D1): `FormField` (overridable `autoComplete`), `src/lib/form-rules.ts`,
  `UNKNOWN_SAVE` / `failureOf` / `readSaveError` into `src/api/submit-error.ts`, and `use-forgetful.ts`. The existing endpoint
  tests pass with no change other than import paths
- [x] 1.2 `query-keys.ts`: remove the unused `destinations.deliveries`. `useLatestDeadLetters` puts its `limit` in the key (D12)
- [x] 1.3 Move `emptyCopy` out of `DeliveriesPage.tsx` so that the new block reuses the texts per status

## 2. Pure logic

- [x] 2.1 `destination-form.ts` (D2, D7, D9): the create schema, the edit schema (depends on the saved auth header), their default
  values, `toDestinationCreate`, `toDestinationPatch`, and a patch type in which only the removal can have a `null`
- [x] 2.2 Tests of the rules: name of 120 and 121 code points, URL of 2048 and 2049, pasted spaces, the bounds of both numbers,
  `1.5`, `1e4` and empty, header alphabet and length, value of 4096 and 4097, control characters, spaces kept, and every row of
  the table in D9
- [x] 2.3 Tests of `toDestinationPatch`: each field alone, nothing changed, a URL typed back, numbers sent as numbers, an untouched
  name with spaces, the header kept, replaced, renamed with its value, and never `null`

## 3. Data hooks

- [x] 3.1 `use-destinations.ts`: `useDestination` (no request for an invalid id), `useCachedDestination` (never requests) and
  `useDestinationDeliveries(id, status)` with the key and polling of D12
- [x] 3.2 `useCreateDestination` (D4, D5): `gcTime: 0`, forgets its variables, writes the detail and invalidates
  `projects.destinations(id)`, also after no response
- [x] 3.3 `useUpdateDestination` (D10): cancel the running GET, write, invalidate, and refetch after a 404 or no response
- [x] 3.4 Tests with `stubFetch`:
  - the auth value leaves the mutation cache once settled, with success and with a 422, and is never in the query cache
  - a GET that was running during the PATCH doesn't bring the old values back
  - a PATCH refreshes the project's destinations, and doesn't request its endpoints
  - the dashboard's 5 dead letters and this screen's 10 don't share a cache entry

## 4. Create

- [x] 4.1 `DestinationFields.tsx` and `NewDestinationDialog.tsx` (D2, D4): fields with help text, Show / Hide,
  `autoComplete="new-password"`, "Checking DNS…", in-flight lock, closing rules, errors
- [x] 4.2 `ProjectTabs.tsx` (D3): `creating` for both resources, "New destination" at the right on the Destinations tab, one
  `onCreate(resource, opener)` for the tabs, `ResourceEmpty` and `ProjectSetupGuide`, and the success toast
- [x] 4.3 Tests of the form: request body with and without a header, double click sends one POST, pending text with `heldResponse`,
  422 on `url`, on `auth_header.name`, on `auth_header.value` and without a field, 500 with the request id, no response, cancel
  empties the value
- [x] 4.4 Tests in the project's screen: the button only on its tab, the toast (spy on `toast.success`, the toaster is in
  `App.tsx`), the table after the first destination, the focus on the opener or the tab, a 401 that ends on Connect

## 5. Setup guide

- [x] 5.1 `SetupGuide.tsx` and `ProjectSetupGuide.tsx`: the "Create destination" button. Remove `apiRequest`, `RequestLine` and the
  `projectId` prop of `SetupGuide`
- [x] 5.2 Update the tests of `ProjectDetailPage.test.tsx` that expect the API request and no button, and add: "Create destination"
  from the Destinations and Events tabs, the guide moving to the link step, no API request in any step

## 6. Destination detail

- [x] 6.1 `DestinationDetailPage.tsx` (D6): invalid id, 404, error, skeleton, keyed by id, two columns from 1280 px, loading the
  project if it isn't cached, and the only `useUpdateDestination`
- [x] 6.2 `DestinationHeader.tsx` (D11): badge, switch, confirmation to disable, toast on a failed enable, banner
- [x] 6.3 `DestinationForm.tsx` (D7, D8): values that follow the server, Save, Discard, status text, read-only while saving, errors
- [x] 6.4 `AuthHeaderFields.tsx` and `RemoveAuthHeaderDialog.tsx` (D9)
- [x] 6.5 `ReceivesHelp.tsx` (D13)
- [x] 6.6 `DestinationDeliveries.tsx` (D12): tabs in the URL, dead-letter count, table, states, polling, `reportUpdated` and
  "All deliveries"
- [x] 6.7 The delivery sheet on this page, with the selected tab as its focus fallback
- [x] 6.8 `handle.ts` and `Breadcrumbs.tsx` (D14), without requests of their own
- [x] 6.9 Router: lazy load the page on `destinations/:id`, and delete `screens.tsx`, `ScreenPlaceholder.tsx` and the `page()`
  helper

## 7. Detail tests

- [x] 7.1 Not found, malformed id and server error, with no request for deliveries
- [x] 7.2 Switch: confirm and dismiss, body, pending state with `heldResponse`, failure in the dialog and in a toast, banner, a
  waiting row that turns paused at once
- [x] 7.3 Form: one changed field at a time, nothing changed, discard, "Checking DNS…" only with a URL, 422 on each field, 404, no
  response, the focus after saving
- [x] 7.4 Form and server: a refetch with one changed and one untouched field, the switch with unsaved changes, no write while
  another runs
- [x] 7.5 Auth header: keep, replace, rename without the value, first time, remove (confirm, dismiss, focus, other changes kept)
- [x] 7.6 Help text with and without an auth header
- [x] 7.7 Deliveries: requests per tab, deep link, unknown status, count, Live on and off, empty texts, error in its block only
- [x] 7.8 Sheet: open with the keyboard, close, Back, row gone, unsaved form text kept, cancel with Live off
- [x] 7.9 After a change: the project's table, the Destination filter of `/deliveries` and the paused badge there are up to date. A
  Radix Select needs to be opened with the keyboard and a `scrollIntoView` stub
- [x] 7.10 Breadcrumb: pending, 404, with and without the cached project. Wait for the page's heading, not for a link with the name:
  the last crumb also has `role="link"`

## 8. Verify

- [x] 8.1 `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` pass. Format only the files this change touches,
  and check them with `prettier --check --end-of-line auto`
- [x] 8.2 Compare with the prototype's "Destination" at 1280 px and 1100 px. Check the keyboard paths of both dialogs, the form, the
  switch and the tabs
- [x] 8.3 Manual check against the running backend:
  - from an empty project, follow the guide to the end without using the API, and send a webhook
  - create with an auth header to the demo httpbin destination, and check in the response excerpt that it arrived
  - a port that isn't allowed, `ftp://`, and a reserved header name: each message is under its field
  - with `ALLOW_PRIVATE_DESTINATIONS=false`: a host that doesn't exist shows its error under the URL
  - make a delivery fail, correct the URL, and see the next attempt succeed
  - disable with a delivery waiting, send another webhook (no delivery is created), and enable: the first one resumes
  - save only the name, and check that the auth header still works. Then remove it
  - the browser's password manager doesn't fill in the header value
  - stop the API during a create and during a save
- [x] 8.4 `docs/ROADMAP.md`: mark P10 as done
