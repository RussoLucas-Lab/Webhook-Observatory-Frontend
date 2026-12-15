## Why

A destination is where events are forwarded, but today it can only be created, fixed or disabled with hand-written API requests,
and `/destinations/:id` is the last placeholder, which three screens already link to. Destinations (roadmap phase P10) completes
the setup inside the app, and the main recovery path: a delivery fails, the user corrects the URL or the auth header, and the
next attempt uses it.

## What Changes

- **New destination:** a button at the right of the project's tabs (Destinations tab) and in the setup guide's destination step.
  The form has the name, the URL, the timeout, the maximum number of attempts and an optional auth header (name and value).
- **Setup guide:** every step now has an action in the app. The API request with its copy button is gone.
- **Destination detail** at `/destinations/:id`: an edit form, the enable switch, what the destination receives, and its
  deliveries.
- **Edit form:** only changed fields are sent, the URL in particular, because sending it makes the server check its DNS name
  (about 3 s, "Checking DNS…"). The server's URL errors are shown under the field.
- **Auth header:** the value is write-only ("•••• set"). It can be replaced in the form, or removed with a confirmation.
- **Disabling** asks for confirmation, because waiting deliveries are paused and new events create none. Enabling doesn't ask.
- **Deliveries to this destination:** status tabs with the 10 newest of each, opening the delivery sheet, and a link to the full
  list.
- **Breadcrumb:** `/destinations/:id` shows "Payments / Billing" instead of "Projects / b3f1c7a2".

Non-goals:
- the endpoints linked to a destination (the API has no such lookup, G8), and linking from the destination's side
- deleting a destination (G9), sending a test request to it (G16), or retrying its deliveries in bulk (G14)
- changing the Deliveries list, or adding row actions to the new block
- the audits of P11
- any new npm dependency

## Capabilities

### New Capabilities
- `destination-create`: the "New destination" action, the form, the field rules, the request and its errors.
- `destination-detail`: loading one destination, its header, enabling and disabling, and the help about what it receives.
- `destination-settings`: the edit form, the PATCH rules, the DNS pending state and the auth header.
- `destination-deliveries`: the deliveries to one destination, with status tabs.

### Modified Capabilities
- `project-resources`: the requirement "Creating endpoints and destinations through the API" is removed.
- `project-setup-guide`: the destination step has an action in the app, and no step shows an API request.
- `app-shell`: the breadcrumb of a destination shows its project and its name, and no route renders a placeholder any more.
- `name-resolution`: creating or changing a destination refreshes the name index and the filter options.
- `delivery-sheet`: the destination detail is also a host page.

## Impact

- New:
  - `src/features/destinations/`: page, dialog, form, deliveries block, pure helpers and tests
  - `src/api/hooks/use-destinations.ts`
- Changed:
  - `src/features/projects/`: `ProjectTabs`, the three tabs, `ResourceEmpty`, `ProjectSetupGuide`, `SetupGuide`
  - moved out of `src/features/endpoints/` and `use-endpoints.ts`, without a change in behaviour: the labelled field, the name,
    header and secret rules, the save-failure helpers and the mutation wrapper that forgets secrets
  - `src/api/query-keys.ts`, `src/api/hooks/use-latest-dead-letters.ts`, `src/features/deliveries/DeliveriesPage.tsx` (its empty
    texts move out), `src/routes/router.tsx`, `src/routes/handle.ts`, `src/components/shell/Breadcrumbs.tsx`, `docs/ROADMAP.md`
- Removed: `src/features/placeholder/screens.tsx` and `ScreenPlaceholder.tsx`.
- API calls (no backend changes): `POST /api/v1/projects/{id}/destinations`, `GET` and `PATCH /api/v1/destinations/{id}`,
  `GET /api/v1/deliveries?destination_id=&status=`, `GET /api/v1/stats/overview?destination_id=`, `GET /api/v1/projects/{id}`.
- Dependencies: none new.
