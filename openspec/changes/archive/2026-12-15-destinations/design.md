## Context

`/destinations/:id` renders a placeholder, and the setup guide shows an API request for creating a destination. What exists
already:
- **P9:** the create pattern (`NewEndpoint`, owned by `ProjectTabs`), `EndpointField`, `SettingsDialog`, `use-endpoints.ts`
  (writes, recovery after a failure, secrets kept out of the mutation cache) and the header switch.
- **P8:** `project-form.ts` and its PATCH rules, the setup guide with an `actions` slot per step.
- **P6 and P7:** `DeliveriesTabs`, `useDeadLetterCount({ destinationId })`, `useDeliverySheet`, `DeliverySheet`,
  `queryKeys.deliveries.latest(params)`.
- **Shared since P9:** `src/api/submit-error.ts`, `FormErrors`, `RowLink`, `table-classes`.

Facts about the API, from `openapi.json` (identical to the running API on 2026-12-14) and the backend at `b21b7cd`:
- PATCH applies only the members that are present. `null` is a 422 for every one except `auth_header`, where it removes the
  header, although the generated type `DestinationUpdate` allows `null` everywhere.
- `auth_header` is `{ name, value }`, both required. A name can't be changed without sending the value again, and the stored
  value is never returned.
- `url` is checked on the server whenever it is sent, before anything is written: syntax, port, and then a DNS lookup of up to
  3 s. A failure is a 422 with `loc ["body","url"]`, a generic `detail`, and nothing is saved. With
  `ALLOW_PRIVATE_DESTINATIONS=true`, the usual local setup, there is no DNS lookup at all.
- A 422 of the auth header has `loc ["body","auth_header","name"]` or `["body","auth_header","value"]`. Reserved names
  (`Host`, `Content-Type`, `Idempotency-Key`, `X-Webhook-Observatory-*`…) are rejected.
- `name` is 1–120 characters, not trimmed. `url` is 1–2048. `timeout_ms` is 1000–30000, 10000 by default. `max_attempts` is
  1–10, 5 by default. An auth value is 1–4096 characters without control characters.
- A new URL, timeout or auth header applies to the next attempt of existing deliveries. `max_attempts` is copied into each
  delivery when it is created, so a new value applies only to new ones.
- Disabled means: the worker doesn't claim the waiting deliveries, a request in progress finishes, and new events create **no**
  delivery to it, not even later. Enabling resumes the waiting ones.
- `POST .../destinations` is not idempotent, and a destination can't be deleted. PATCH is idempotent and never answers 409.

## Goals / Non-Goals

**Goals:**
- Correcting a broken destination is fast, and never loses a setting the user didn't touch, the auth header above all.
- The layout of the prototype's "Destination" screen, plus the parts it doesn't draw.
- No second copy of the form helpers: what P9 and P10 share moves to a common place.

**Non-Goals:**
- See the proposal. Also: no change to what the Deliveries or Endpoint screens show.

## Decisions

**D1. Module layout.** In `src/features/destinations/`:
- page: `DestinationDetailPage.tsx`, `DestinationHeader.tsx`, `DestinationForm.tsx`, `AuthHeaderFields.tsx`,
  `RemoveAuthHeaderDialog.tsx`, `ReceivesHelp.tsx`, `DestinationDeliveries.tsx`
- create: `NewDestinationDialog.tsx`
- shared by both forms: `DestinationFields.tsx`
- pure: `destination-form.ts` (schemas, create body, PATCH builder)

Data hooks go in `src/api/hooks/use-destinations.ts`. These move, with no change in behaviour, and the P9 tests must pass with
only import paths changed:

| From | To |
|---|---|
| `EndpointField` | `src/components/common/FormField.tsx`; `autoComplete` becomes overridable, "off" by default |
| name, header name and secret rules in `endpoint-form.ts` | `src/lib/form-rules.ts`; the secret's maximum becomes a parameter |
| `UNKNOWN_SAVE`, `failureOf`, `readSaveError` in `settings-failure.ts` | `src/api/submit-error.ts`; `closesDialog` stays |
| `useForgetful` in `use-endpoints.ts` | `src/api/hooks/use-forgetful.ts` |

**D2. Create form.** Dialog "New destination", like "New endpoint". All fields are always visible:

| Field | Rule before sending | Sent as |
|---|---|---|
| Name | trimmed, 1–120 code points | string |
| URL | trimmed, 1–2048 code points | string |
| Timeout (ms) | whole number, 1000–30000; starts as 10000 | number |
| Max attempts | whole number, 1–10; starts as 5 | number |
| Auth header name (optional) | trimmed, 1–100 token characters | in `auth_header` |
| Auth header value (optional) | as typed, at most 4096 code points, no control characters | in `auth_header` |

- Name and value go together: with only one of them, the missing one shows an error. With neither, `auth_header` is `null`.
- The URL rules aren't repeated in the app: the allowed ports depend on the server's settings, and its messages are good. The
  same goes for the reserved header names. The help text says which kind can't be used.
- The numbers are text inputs with `inputMode="numeric"`, and the form holds strings. `type="number"` accepts `1e4`, changes with
  the mouse wheel, and gives an empty string for anything invalid.
- The form's fields are named as the API names them, nested ones included (`auth_header.value`). `readSubmitError` joins
  `loc` with `.`, so the server's errors reach them without a mapping.

**D3. Who owns the create flow.** `ProjectTabs`, for the reason of P9's D3: the first destination makes the table replace the
guide that opened the form. Its state becomes `creating: "endpoint" | "destination" | null`, and the tabs, `ResourceEmpty` and
`ProjectSetupGuide` get one `onCreate(resource, opener)` instead of a second callback next to `onCreateEndpoint`.

After a 201 the dialog closes, a success toast says "Destination created" with "Link it to an endpoint so that it receives
events.", and the user stays on the same tab (Q1). The toast matters: a destination without a link does nothing, and the
Destinations tab has no guide once it has a row. The focus goes to the opener or, if it is gone, to the selected tab.

Nothing is lost if the user leaves during the request, so there is no leave guard, unlike P9.

**D4. Create errors.** As in P9's D5, except the text without a response: "The destination may have been created. Check the list
before trying again." A duplicate can't be deleted, only disabled. The list is requested again.

**D5. Secrets.** The auth value is in the variables of the create and update mutations. Both use `gcTime: 0` and `useForgetful`
(P9's D2). After a successful save the input is emptied. The value is never in a toast, the URL, storage or a log.

The inputs use `autoComplete="new-password"`, not `"off"`. The edit form is on the page all the time, and browsers may ignore
`off` for passwords: one could fill in the admin key saved on Connect, and the next "Save changes" would replace the auth header
with it.

**D6. Detail page.** The prototype's two columns: at the left (at most 440 px) header, banner, form and help, at the right the
deliveries. Below 1280 px they stack, because the right column would be about 400 px wide, too narrow for seven tabs and five
columns.
- States as in P9's D9: an invalid id and a 404 show "Destination not found", without mentioning retention. The deliveries are
  requested only once the destination has loaded.
- The project is loaded if it isn't cached, for the breadcrumb. A failure isn't shown.
- The destination isn't polled, like the other configuration (decided in P8). Opening the screen refetches it.

**D7. The edit form follows the server.** Unlike P9's dialogs, this form is always on screen, so the destination can change under
it: the refetch on opening, or the switch. For each field: if the user hasn't changed it, it takes the new server value; if they
have, the typed text stays. react-hook-form does this with `values` and `resetOptions: { keepDirtyValues: true }`. If that turns
out to mishandle the nested fields, the same rule is written by hand with `resetField`. The tests check the rule, not the API.

`toDestinationPatch(current, values)` compares with the server values on the screen, so it sends only what the user changed:
- `name` and `url` are compared raw and trimmed, as in P8, so an untouched name with spaces isn't sent. The two numbers are
  compared as numbers.
- `auth_header` is sent only with a typed value, always as `{ name, value }`. The return type doesn't allow `null` for any
  member, so no bug in the form can remove the header. Removing is a separate action with the literal `{ "auth_header": null }`.

*Alternative:* compare with the values at mount. Rejected: with stale cached data, saving could send a value that nobody typed.

**D8. Saving.** One "Save changes" button, as drawn, and "Discard changes" while something differs.
- The text next to the button is a status region. While saving with a URL in the body, the button says "Checking DNS…" and the
  text "The server checks the host name. This can take about 3 s." Without a URL in the body it says "Saving…". Creating always
  sends a URL. Afterwards the text is "Saved", until the next edit.
- With nothing changed, no request is sent and the text is "No changes to save".
- While saving, the fields are read-only and the button is `aria-disabled`, with an in-flight ref. Both keep the focus, which
  `disabled` would drop. P9's dialogs don't have that problem, because they close.

**D9. Auth header in the edit form.** Two fields, as drawn: the name, with its current value, and "Value (write-only)", always
empty, with "•••• set" as its placeholder and in its help text when there is one. `AuthHeaderFields` decides from
`has_auth_header`:

| Header set | Name | Value | Result |
|---|---|---|---|
| yes | unchanged | empty | keep it, nothing sent |
| yes | changed | empty | error under the value: the API stores both together, so it must be typed again |
| yes | empty | any | error under the name: use "Remove" |
| yes or no | filled | filled | `{ name, value }` |
| no | empty | empty | nothing sent |
| no | one of them | | error under the missing one |

"Remove" is next to the fields while a header is set. It opens `ConfirmDialog`, as removing the signature secret does in P9, and
keeps unsaved changes in the other fields. Afterwards the focus goes to the name field, because the button is gone.

When a header is set, the URL's help text says that it is also sent to a new URL. The API keeps it when the URL changes.

**D10. Writing a destination.** `useUpdateDestination(destination)`. On success, as in P9's D11: cancel a running GET of the
destination, write the response to `destinations.detail(id)` and invalidate `projects.destinations(project_id)`. That covers the
table, the name index (and with it the "paused" of every delivery), the filters, the combobox and the replay dialog. The lists
of linked destinations have no stale time, so they refetch when their screen opens.

The page owns the only instance: one write at a time. While one runs, Save, the switch and "Remove" can't start another. So two
responses never race for the cache.

| Result | Form | Disable and "Remove" dialogs | Enable |
|---|---|---|---|
| 404 | destination refetched, "Destination not found" | same | same |
| 422 | under the field, or in a banner | banner in the dialog | toast |
| other status | danger banner with the request id | same, in the dialog | toast |
| no response | warning: "saving again is safe"; refetched | same, in the dialog | toast; refetched |

The hook sets `errorToast: false`, and enabling calls `toastApiError` itself, except for a 401.

**D11. Enable and disable.** The same switch and place as on the endpoint's screen (Q2).
- **Off:** opens `ConfirmDialog`: waiting deliveries are paused until it is enabled, one being sent now finishes, and new events
  create no delivery to it, also not later. The switch stays on until the API answers.
- **On:** no confirmation. It only resumes what the user configured.
- While disabled, a banner in the paused colours repeats it. It has no button: the switch is above it.

**D12. Deliveries block.** Title "Deliveries to <name>", with the status tabs of `/deliveries` (`DeliveriesTabs`, with its
dead-letter count for this destination) and the **10 newest** of the selected tab, from
`GET /deliveries?destination_id=<id>&status=<status>&limit=10` (Q3). "All deliveries" links to `/deliveries` with the same
destination and status.
- Columns as drawn: status, event (short id, linked, with `ReplayTag`), tries, last error, created. The row opens the sheet,
  which has Cancel, Replay and the countdown.
- "Paused" is derived from the loaded destination, not from the name index: it is right at once after the switch, and the block
  doesn't load every project's lists.
- The tab is `?status=` in the URL, replacing the history entry, like the project's tabs. Unknown values mean All.
- It polls at the Live interval and is what the page reports to the Live context, as P9's recent events. Its key is under
  `deliveries.lists()`, so a cancel or a replay refreshes it with Live off too.
- **The key includes the limit.** The dashboard's `useLatestDeadLetters` uses `deliveries.latest({ status, destination_id })` with
  a limit of 5. Without the limit, this block's Dead letter tab would share its cache entry and show 5 rows. Both put `limit`
  in the key.
- `queryKeys.destinations.deliveries` is removed. Nothing uses it, and an invalidation of `deliveries.lists()` wouldn't reach it.

**D13. Help text.** "What this destination receives", under the form: a `POST` with the original body and content type,
`Idempotency-Key` (the delivery's id, the same on every retry), `X-Webhook-Observatory-Delivery-Id`, `-Event-Id` and `-Attempt`,
and the auth header, if set. The sender's other headers and the query string aren't forwarded, and redirects aren't followed.

**D14. Breadcrumb and route.** `RouteHandle.resource` gets `destination`, and the crumbs work as for an endpoint, reading only the
cache. The project's crumb links to `/projects/<id>?tab=destinations`, the list the destination is in. With the last placeholder
gone, `screens.tsx`, `ScreenPlaceholder.tsx` and the `page()` helper of the router are deleted.

## Risks / Trade-offs

- [Leaving the page discards unsaved changes without asking] → the same as a project's inline edit (Q5).
- [Two people edit the same destination] → the last save wins, per field, because only changed fields are sent. The API has no
  version check.
- [After a URL change, the stored auth header goes to the new host] → the help text says so (D9).
- [A destination with many deliveries shows only 10 per tab] → "All deliveries" opens the complete list, already filtered.
- [Moving the P9 helpers could break its forms] → no behaviour changes, and the P9 tests must pass with only import paths changed.
- [The DNS wait can't be seen locally with `ALLOW_PRIVATE_DESTINATIONS=true`] → the tests hold the response, and the manual check
  has one step with the variable off.

## Migration Plan

Frontend only. The route switches from the placeholder to the page. Rollback is reverting the change.

## Open Questions

All resolved on 2026-12-14 with the recommended default, which is what the specs describe.

- **Q1 (RESOLVED: recommended default accepted). Where is the user after creating a destination?** The prototype opens the detail screen as a form.
  - *Recommended default:* on the same tab, with a toast that says to link it (D3). It is what was decided for endpoints.
  - *Alternative:* open the new destination's screen, as creating a project does.
- **Q2 (RESOLVED: recommended default accepted). Where is the control to disable?** The brief and the roadmap say "disable switch". The prototype has a "Disable destination"
  button inside a permanent purple banner under the form, with no confirmation.
  - *Recommended default:* a switch in the header, as on the endpoint's screen, with a confirmation, and the banner only while
    disabled (D11).
  - *Alternative:* the banner and button as drawn, opening the same confirmation.
- **Q3 (RESOLVED: recommended default accepted). How much does the deliveries block show?**
  - *Recommended default:* the 10 newest per tab, without row actions, and a link to the full list (D12).
  - *Alternative:* the complete Deliveries list inside the page, with "Load more", live merge and row actions. It needs
    `DeliveriesPage` to be split first.
- **Q4 (RESOLVED: recommended default accepted). How is the auth header removed?**
  - *Recommended default:* its own "Remove" with a confirmation, applied at once (D9), like the signature secret.
  - *Alternative:* emptying the name removes it on "Save changes". Fewer steps, but easy to do by accident, and the value can't
    be recovered.
- **Q5 (RESOLVED: recommended default accepted). Should leaving with unsaved changes ask first?**
  - *Recommended default:* no, as in the rest of the app. It can be decided for every form in P11.
  - *Alternative:* a "Discard changes?" dialog with `useBlocker`.

### Source notes (no blocking mismatch)

- The design was checked in the exported prototype (`docs/design/project/Webhook Observatory.dc.html`, lines 240–245 and 271–290),
  not in the live Claude Design project.
- The prototype's URL error, "URL host does not resolve (dns_error)", isn't what the API answers: it is "host could not be
  resolved", and `dns_error` is a code of attempts. The app shows the server's message.
- The prototype edits the header's name and value as if they were independent. The API needs both (D9).
- The prototype's deliveries panel has no status tabs (M6 in `DESIGN_HANDOFF.md`). The brief asks for them.
- The prototype says "Receives the original body and content type, plus `Idempotency-Key` and `X-Webhook-Observatory-*` headers". It
  omits the auth header (D13).
- "+ New destination" opens the detail screen in the prototype, and the create form isn't designed.
- The generated `DestinationUpdate` allows `null` for fields where the backend rejects it. `DestinationCreate` marks `timeout_ms`
  and `max_attempts` as required, but the API has defaults. The app always sends both.
- The endpoints linked to a destination can't be shown (G8). Neither the prototype nor the brief asks for them.
