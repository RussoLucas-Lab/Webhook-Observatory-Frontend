## Context

`/endpoints/:id` renders a placeholder, and the setup guide shows API requests for creating and linking endpoints. What
exists already:
- **P8:** the project's tabs, the setup guide with an `action` slot per step, and the form pattern of `NewProjectDialog`
  (in-flight lock, errors under the fields, banners, request id). Its D13 says where P9 plugs in.
- **P5:** `ConfirmDialog`, with extra content and a flag that disables only the confirm button.
- **P4:** `useLinkedDestinations` and `useProjectDestinations`, used by the replay dialog.
- **Connect:** a secret input with Show / Hide.

Facts about the API, from `openapi.json` and the backend at `b21b7cd` (the commit this repo matches):
- `token` and `ingest_url` are only in the create response. The token can't be read or rotated later.
- `GET /endpoints/{id}` has `token_prefix`, but not the base of the ingest URL, and no route exposes it (G13).
- `POST .../endpoints` is not idempotent. PATCH, revoke, link and unlink are.
- `name` is 1–120 characters and not trimmed. A header name is 1–100 characters of the HTTP token alphabet. A secret is
  1–255 characters without control characters.
- The two headers must differ, ignoring case, **also when there is no secret**. On PATCH the check uses the stored value of
  the header that isn't sent, and the error's `loc` is the one that was sent.
- The event id header can't be one whose value is stored redacted (`authorization`, anything with `token`, `secret`…).
- `signature_secret: null` removes the secret and `event_id_header: null` turns deduplication off. `null` is a 422 for
  `name`, `status` and `signature_header`, although the generated type `EndpointUpdate` allows it.
- Every 409 on PATCH, link and unlink means the same: the endpoint is revoked. Even `{}` gets it.
- A disabled endpoint answers 404 to senders. Neither disabling nor revoking stops deliveries already queued.
- A destination can be linked while disabled. It gets no deliveries until it is active.

## Goals / Non-Goals

**Goals:**
- A user can't lose the ingest URL by accident, and the app can't leak it.
- The layout of the prototype's "Endpoint detail", one-time and revoke dialogs, plus the parts it doesn't draw.
- Shared form helpers that P10 can reuse as they are.

**Non-Goals:**
- See the proposal. Also: no change to what the Events screen shows or requests.

## Decisions

**D1. Module layout.** In `src/features/endpoints/`:
- page: `EndpointDetailPage.tsx`, with `EndpointHeader.tsx`, `IngestUrlCard.tsx`, `SignatureCard.tsx`, `DedupCard.tsx`,
  `LinkedDestinations.tsx`, `DestinationCombobox.tsx`, `RecentEvents.tsx`
- create: `NewEndpoint.tsx` (owns both dialogs), `NewEndpointDialog.tsx`, `OneTimeUrlDialog.tsx`
- other dialogs: `SignatureDialog.tsx`, `DedupDialog.tsx`, `RevokeDialog.tsx`
- pure: `endpoint-form.ts` (schemas, create body, PATCH builder), `curl-example.ts`

Data hooks go in `src/api/hooks/use-endpoints.ts`. `useLinkedDestinations` stays where it is.

Three things of P8 move out of `features/projects`, without a change in behaviour, because P9 and P10 need them:
- `SubmitFailure` and `readSubmitError`, made generic over the form's fields → `src/api/submit-error.ts`
- `FieldMessage` and `SubmitFailureBanner` → `src/components/common/FormErrors.tsx`
- `RowLink` and `table-classes.ts` → `src/components/common/`

**D2. The token never reaches a cache.** TanStack keeps the result and the variables of a mutation in its cache for 5 minutes,
and as long as the component is mounted. So:
- `useCreateEndpoint`'s `mutationFn` takes `token` and `ingest_url` out of the response, hands them to a callback, and returns
  only the rest. The mutation's `data` and `endpoints.detail(id)` never contain them, not even for a moment.
- They live only in the state of `NewEndpoint`, which is cleared when the dialog closes. Never in storage, the URL, history
  state, a toast or a log.

The signature secret is in the variables of the create and signature mutations. Both use `gcTime: 0` and call `reset()`
once settled, so it is gone from the mutation cache when the request ends. While the form is open, the form holds it anyway.

*Alternative:* only `gcTime: 0` and `reset()` for the token too. Rejected: it would be in the cache until then, and one
forgotten `reset()` would be a silent leak.

**D3. Who owns the create flow.** `NewEndpoint` is rendered by `ProjectTabs`, above the tab panels, and not by the button or
the guide. Creating the first endpoint makes the Endpoints tab replace the guide with the table, and a dialog inside the
guide would disappear with the token in it. The three tabs get an `onCreateEndpoint` callback and pass it to the guide.

After the dialog closes, the user stays on the same tab of the project (Q1): the table shows the new row, or the guide shows
the next step. The focus goes to the element that opened the form, and if that is gone, to the selected tab.

The form and the one-time dialog are two dialogs. When the first closes because the second opens, it must not move the
focus to the opener (`onCloseAutoFocus` is prevented), or it would take it out of the second.

**D4. Create form.** All fields are always visible. The form isn't in the prototype, so it follows "New project":

| Field | Rule before sending | Sent as |
|---|---|---|
| Name | trimmed, 1–120 code points | string |
| Signature secret (optional) | as typed, at most 255 code points, no control characters | `null` when empty |
| Signature header | trimmed, 1–100 token characters; starts as `X-Signature` | string |
| Event id header (optional) | trimmed, as above, and different from the signature header, ignoring case | `null` when empty |

- The secret is a password input with Show / Hide and `autoComplete="off"`, like the key on Connect. It isn't trimmed: a space
  may be part of it.
- The list of sensitive header names isn't copied into the app. It could change in the backend, and its 422 goes under the
  field. The help text says that headers such as `Authorization` can't be used.

**D5. Create errors.** As in P8 (D7 of `projects`), with two differences:
- **No response:** the endpoint may exist, and then its URL is lost for good. The warning says so: "If it appears in the list,
  its URL can't be recovered: revoke it and create another one". The list is requested again. Any failure that isn't an
  `ApiError` counts as no response, for example a 201 whose body was cut off.
- **404:** the project is gone. Banner with the `detail`.

**D6. One-time dialog.** An `AlertDialog` with a single button, "I've copied it".
- Escape is prevented, `AlertDialog` already ignores clicks outside, and there is no X.
- The initial focus is on "Copy ingest URL", not on "I've copied it": the form is submitted with Enter, and a second Enter
  would close the dialog before the user sees it. Radix focuses nothing by itself without an `AlertDialogCancel`.
- The URL and the token are shown complete, in read-only fields that select their text on focus. The prototype truncates them,
  but `navigator.clipboard` doesn't exist on plain HTTP outside localhost, which is usual for a self-hosted tool. Then the only
  way is to copy by hand, so a failed copy also shows a visible message. `CopyButton` gets an optional `onResult` for that.
- "I've copied it" is always enabled. Requiring a click on Copy would lock out whoever copied by hand.

**D7. Leaving the page.** Back, Forward or a reload would unmount the dialog. From the moment the POST is sent until the dialog
closes:
- `useBlocker` blocks navigation inside the app. A blocked one is reset at once, so the dialog simply stays.
- `beforeunload` makes the browser ask before a reload or closing the tab. Browsers don't let a page do more.

A 401 still goes to Connect, because the guard unmounts the page and its blocker. `useBlocker` needs a data router, so these
tests use `renderApp`.

**D8. The curl example.** It uses the real URL, since copying is its purpose:

```
curl -X POST 'http://localhost:8000/ingest/<token>' \
  -H 'Content-Type: application/json' \
  -d '{"type":"ping"}'
```

With a secret, that request would get a 401, and the new endpoint would look broken. The example then computes the signature
with `openssl`, with `SECRET='<your signature secret>'` to fill in. The app doesn't put the real secret there. `curl-example.ts`
quotes every value for the shell, because a header name may contain `'`, `` ` `` or `$`.

**D9. Detail page.** One column as in the prototype, at most 960 px wide: header, banner, ingest URL, the two cards side by
side, linked destinations, recent events.
- States like a project's (D8 of `projects`): invalid id and 404 show "Endpoint not found", without mentioning retention.
  Cards that need requests mount once the endpoint has loaded.
- The page also loads its project, if it isn't cached, for the breadcrumb and the link back. If that fails, nothing is shown
  as an error: the crumb keeps the short id.
- The endpoint, its links and its project don't poll, like the other configuration (decided in P8). Opening the screen
  refetches the endpoint and its links.

**D10. Masked URL.** `…/ingest/Ab3dE9xQ••••`, as in the brief. The prototype shows `http://localhost:8000/ingest/…`, but the API
doesn't return that base, and the address the app uses for the API can be another one. A wrong URL is worse than a partial
one. It has no copy button, and the text says that the full URL was shown once.

**D11. Writing an endpoint.** Every PATCH goes through `useUpdateEndpoint(endpoint)`. On success, as in P8: cancel a running GET
of the endpoint, write the response to `endpoints.detail(id)` (`exact`, because the linked destinations share the prefix) and
invalidate `projects.endpoints(project_id)`, which covers the table, the index and the filters.

`toEndpointPatch(base, values)` returns only what differs from the values the dialog opened with. Its type doesn't allow
`null` for `name`, `status` and `signature_header`. An empty secret means "keep it" and is never sent as `null`. Removing is a
separate action with the literal body `{ "signature_secret": null }`, so no bug in a form can remove a secret.

**D12. Enable switch.** Labelled "Enabled", from shadcn. It is disabled while the request runs and changes when the API
answers, not before: an optimistic switch would say "receiving" while webhooks get a 404. It asks for no confirmation (Q4).
While disabled, a banner says that webhooks get a 404, and that queued deliveries are still sent.

**D13. Signature card.**

| State | Shows | Actions |
|---|---|---|
| No secret | "Not signed", and that any request to the URL is accepted | "Set secret" |
| Secret set | "Signed", the header name, "The secret can't be shown" | "Change", "Remove" |

One dialog serves "Set secret" and "Change": the secret and the header. In "Change" the secret may stay empty, which keeps the
current one, so the header can be corrected without typing the secret again. The text says that a change applies at once, so
webhooks signed with the old secret get a 401. "Remove" uses `ConfirmDialog`.

**D14. Deduplication card.** The event id header, or "Off". "Change" opens a dialog with that one field, and leaving it empty
turns it off (Q2). The text says what it does: a repeated id on this endpoint is answered with a success and stored once.

**D15. Linked destinations.** The complete list from `useLinkedDestinations`, the key the replay dialog and the setup guide
use. Each one is a chip: its name, linked to `/destinations/:id`, "Disabled" if it is, and "Unlink <name>".
- Unlinking asks for no confirmation: linking again restores it, and only future events change (Q4).
- After a PUT or DELETE the list is requested again, instead of guessing its order. A destination can't be linked or unlinked
  twice at the same time.
- The focus after unlinking goes to "Link destination".

**D16. Combobox without a dependency (Q5).** shadcn's recipe needs `cmdk`, which isn't approved. `DestinationCombobox` is
built in the existing `Popover` with the ARIA combobox pattern: an input that filters by name, a listbox,
`aria-activedescendant`, and the arrows, Enter and Escape. It loads `useProjectDestinations(projectId, { fresh: true })` only
while open, and lists the destinations that aren't linked, with the disabled ones marked. It has texts for: loading, failed
with Retry, no destinations (with a link to the project's Destinations tab), all linked, and no match.

**D17. Recent events.** The 10 newest, from `GET /events?endpoint_id=<id>&limit=10`, with the prototype's four columns:
received, delivery status, external id and size. "All events" links to `/events?endpoint_id=<id>`.
- It isn't `EventsList`: that one has 7 columns, "Load more", and loads the whole name index for a column that would repeat
  the endpoint's name.
- It polls at the Live interval, like the dashboard's latest dead letters. Sending the `curl` example and seeing it arrive is
  what a user does on this screen. Its key, `events.latest(params)`, is under `events.lists()`.
- It is the only block that reports to the Live context.

**D18. Revoke.** `ConfirmDialog` with a text input inside. The button is enabled when the typed text equals the name, both
trimmed, with the same case. If the name has no visible characters (the API accepts `" "`), the token prefix is asked for
instead. Enter in the input confirms when it matches.

On success: write the response, invalidate as in D11, and move the focus to the heading, because the button is gone.
With no response, the dialog says that revoking again is safe and the endpoint is refetched.

Once revoked, the screen keeps the badge, the cards, the links and the events, but has no switch, no Revoke, and no action
in any card. Nothing is shown disabled. The banner has the revocation time.

**D19. Errors of the detail page's writes.**

| Result | Dialogs (signature, deduplication, remove, revoke) | Switch, link, unlink |
|---|---|---|
| 409 | dialog closes, toast with the `detail` and request id, endpoint refetched | same toast and refetch |
| 404 on PATCH or revoke | "Endpoint not found" | same |
| 404 on link or unlink | – | toast; endpoint, links and project destinations refetched |
| 422 | under the field, or in a banner | toast |
| other status | danger banner with the request id | toast |
| no response | warning: "saving again is safe" | toast, and the data refetched |

After a 409 the refetch brings `revoked`, and the banner explains the rest. A 404 on a link can be about the destination, so
the refetch decides.

**D20. Setup guide.** The endpoint step shows a "Create endpoint" button, and the link step a link "Link a destination to
<name>" that opens that endpoint's screen. `useSetupProgress` already has the candidates: the newest active one is used, or the
newest one that isn't revoked. The destination step keeps its API request until P10. Linking invalidates the key the step reads,
so going back shows it as done.

**D21. Breadcrumb.** "shop-prod / shopify-orders", as in the prototype, with the project linked. `RouteHandle.resource` gets the
value `endpoint`. The crumb reads the cached endpoint and project and never requests them. Until the endpoint is there:
"Projects / <short id>".

## Risks / Trade-offs

- [The browser is closed, or the session ends with a 401, while the one-time dialog is open] → the URL is lost. The page can't
  prevent it. The way out is to revoke and create another one.
- [`useBlocker` and `beforeunload` could trap the user] → they are active only from the POST until the dialog closes, and
  "I've copied it" is always enabled.
- [The token is on the screen, and in the clipboard] → that is the purpose of the dialog. Nothing else keeps it.
- [An in-house combobox can have accessibility mistakes] → it follows the ARIA pattern and has keyboard tests (Q5).
- [Disabling by mistake loses webhooks if the sender doesn't retry] → the banner says it at once, and one click reverts it (Q4).
- [Moving P8 helpers could break its forms] → the move changes no behaviour, and the P8 tests must pass unchanged.
- [Until P10, a destination must still be created through the API] → the guide and the combobox's empty state lead to the
  request.

## Migration Plan

Frontend only. The route switches from the placeholder to the page, and `EndpointDetailScreen` is removed. Rollback is
reverting the change.

## Open Questions

- **Q1 (RESOLVED: recommended default accepted). Where is the user after "I've copied it"?** The prototype only closes the dialog.
  - *Recommended default:* on the same tab of the project (D3). The next step, creating a destination, is there, and from the
    Events tab the guide shows it.
  - *Alternative:* open the new endpoint's screen, as creating a project does.
- **Q2 (RESOLVED: recommended default accepted). Can the signature header and the event id header be changed after creating?** The brief only asks to set, replace or
  remove the secret, and shows the deduplication header without an action. The API allows both.
  - *Recommended default:* yes, both (D13, D14). With a wrong signature header every webhook gets a 401, and the only other
    fix would be to revoke the endpoint and give the sender a new URL.
  - *Alternative:* show them read-only, as drawn.
- **Q3 (RESOLVED: recommended default accepted). Can an endpoint be renamed?** The API allows it, but the roadmap, the brief and the prototype don't mention it.
  - *Recommended default:* not in P9. `toEndpointPatch` supports `name`, so adding it later is small.
  - *Alternative:* add inline edit of the name, as in the project's header.
- **Q4 (RESOLVED: recommended default accepted). Which actions ask for confirmation?**
  - *Recommended default:* revoking (typing the name) and removing the secret. Disabling and unlinking don't: both can be
    undone with one click, and the prototype doesn't ask either.
  - *Alternative:* also confirm disabling, because webhooks that arrive meanwhile are rejected and may be lost.
- **Q5 (RESOLVED: recommended default accepted). How is the destination combobox built?**
  - *Recommended default:* in the app, with the existing `Popover` (D16). No new dependency.
  - *Alternative:* approve `cmdk` and use shadcn's `command`. Or a plain menu (`DropdownMenu`, already installed), without
    a filter.

### Source notes (no blocking mismatch)

- The live Claude Design project wasn't reachable. The design was checked in the exported prototype
  (`docs/design/project/Webhook Observatory.dc.html`, lines 251–269, 312–348 and 475–519).
- The prototype shows the base of the ingest URL on the detail page. The API doesn't provide it (D10).
- The prototype's one-time dialog has the URL and the `curl` example. The brief and the roadmap also ask for the token, so it
  has its own field. The prototype shortens the token inside the example, and here it is complete.
- In the prototype, "+ New endpoint" opens the one-time dialog directly. The form isn't designed, and neither are the secret
  dialogs and the combobox.
- The prototype keeps a dimmed switch and Revoke button on a revoked endpoint. They are left out here.
- The generated `EndpointUpdate` type allows `null` for `name`, `status` and `signature_header`, but the backend rejects it.
  `EndpointCreate` marks `signature_header` as required, but the API has a default. The app always sends it.
