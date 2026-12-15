## Context

- `session-store.ts` keeps `{ baseUrl, apiKey }` in one of the two storages and is readable outside React.
- Connect validates with `GET /api/v1/projects?limit=1`, outside the global 401 handling.
- A mutation that fails with 403 already shows the API's "This API key is read-only." with the request id. Checked in a browser
  against the backend: the switch of an endpoint sends the PATCH, gets the 403 and shows the toast.
- With the read-only key all eight screens load: no `GET` answers 401 or 403.
- Busy controls already use `aria-disabled` instead of `disabled`, so that they keep the focus.

Facts about the API (backend `4afcf77`): `GET /api/v1/access` answers `{ "access": "admin" | "read_only" }`, or the usual 401. With
the read-only key every method other than `GET` under `/api/v1` is a 403, whether the resource exists or not.

## Goals / Non-Goals

**Goals:** nobody fills in a form that can't be saved; one place that decides what "read-only" disables; no change for the admin.

**Non-Goals:** see the proposal.

## Decisions

**D1. `access` in the session.** `Session` gets `access: "admin" | "read_only"`, typed from the generated schema. When a stored
session has no `access`, or an unknown one, it is read as `admin`: before this change only admin keys were used, and treating it as
read-only would lock its owner out of their own app. Nothing is at risk, because the API decides.

**D2. Connect.** The validation request becomes `GET /api/v1/access`, and its answer is saved with the session. Error handling
stays as it is.

**D3. Two wrappers, in `src/features/session/write-access.tsx`.** Not in `components/common`, which must not know the session.

- `WriteButton` has the props of `Button`. In an admin session it renders exactly that `Button`.
- In a read-only session it is `type="button"` and `aria-disabled`, ignores activation, and has a tooltip: "Read-only access: this
  action is disabled". It can be focused, so a keyboard or screen reader user gets the reason too.
- `WriteSwitch` does the same for `Switch`. It still shows the real state.
- `useReadOnly()` is for the cases that aren't a button.

*Alternative:* one check inside `request()` that refuses to write. Rejected: the user would still fill in the form first.

**D4. Where they are used.** The complete list of controls that write or open something that writes:

| Screen | File | Controls |
|---|---|---|
| Projects | `ProjectsPage` | New project, Create project |
| Project | `ProjectHeader` | Edit |
| Project | `ProjectTabs` | New endpoint, New destination |
| Project | `ProjectSetupGuide` | Create endpoint, Create destination |
| Endpoint | `EndpointHeader` | Enabled switch, Revoke |
| Endpoint | `SignatureCard`, `DedupCard` | Set secret / Change, Remove, Change |
| Endpoint | `LinkedDestinations`, `DestinationCombobox` | Unlink (×), Link destination |
| Destination | `DestinationHeader` | Enabled switch |
| Destination | `DestinationForm`, `AuthHeaderFields` | Save changes, Remove auth header |
| Event | `EventHeader` | Replay |
| Deliveries | `DeliveriesTable` | Cancel, Replay of each row |
| Delivery (page and sheet) | `DeliveryDetail`, `DeliveryBanner` | Replay event, Cancel |

"Link a destination to …" in the setup guide is a link to another screen and stays enabled.

**D5. Special cases.**
- `DestinationCombobox`: in a read-only session the trigger is a `WriteButton` without its popover.
- `DestinationForm`: the fields use the `readOnly` they already support, so their values can be read and copied. `submit` returns
  early too, because Enter in a field can submit a form without its button.
- The row actions stay above the row's link (`ABOVE`), so clicking a disabled one doesn't open the delivery.

**D6. Label.** "Read-only" in the top bar, before the health indicator, focusable and with a tooltip: "This key can look at
everything and change nothing". Touch screens have no hover, so there the label is the explanation.

**D7. A test that finds what was forgotten.** One test renders each route with a read-only session and activates every button and
switch on it, then checks that `stubFetch` received only `GET`. A new write button without its wrapper fails it, unless it only opens
a dialog: for that, the test also checks that no dialog with a submit button is open.

**Changed while implementing:**
- `useReadOnly()` lives in `session-store.ts`: a file that exports components can't export a hook too.
- In `WriteSwitch` the tooltip trigger is a span around the switch. As the trigger itself, the switch lost `data-state="checked"`
  and looked empty.
- In a read-only session `LiveToggle` shows "updated … ago" only from the `sm` breakpoint up (still read by screen readers).
  With the label, the top bar was wider than 390 px.

## Risks / Trade-offs

- [A new screen forgets the wrapper] → D7, and the API's 403.
- [Clicking a disabled button does nothing, which can confuse] → the tooltip, the label and the dimmed style.
- [Generated types change a lot (about 1,400 lines)] → commit them separately. Checked with types from the demo branch: the app
  compiles and its 1,025 tests pass without any change.
