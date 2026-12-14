## Why

An endpoint is what receives webhooks, but today it can only be created, disabled, linked or revoked with hand-written API
requests, and `/endpoints/:id` is a placeholder that four screens already link to. Endpoints (roadmap phase P9) makes the
app usable for that part of the setup, including the one moment where the secret ingest URL can be copied.

## What Changes

- **New endpoint:** a button at the right of the project's tabs (Endpoints tab) and in the setup guide's endpoint step. The
  form has the name, an optional signature secret, the signature header (default `X-Signature`) and an optional event id
  header for deduplication.
- **One-time dialog** after creating: the ingest URL, the token and a `curl` example, each with a copy button, and a strong
  warning. It closes only with "I've copied it". The token is never stored, nor kept in the query or mutation cache.
- **Endpoint detail** at `/endpoints/:id`: enable/disable switch, masked ingest URL, signature and deduplication cards,
  linked destinations, and recent events.
- **Linking:** a combobox of the project's destinations adds a link, and each link can be removed. Both affect only future
  events.
- **Revoke:** irreversible, confirmed by typing the endpoint's name. A revoked endpoint is read-only, with a banner. A 409
  (revoked meanwhile) is explained, and the screen is refreshed.
- **Setup guide:** the endpoint step opens the form, and the link step links to the endpoint's screen. Neither shows an API
  request any more. The destination step still does, until P10.
- **Breadcrumb:** `/endpoints/:id` shows "shop-prod / orders" instead of "Projects / 7a2e9d14".

Non-goals:
- creating, editing or disabling destinations, and the `/destinations/:id` screen (P10)
- renaming an endpoint (Q3)
- rotating the token or showing the ingest URL again (the API can't, G15), and sending a test webhook (G16)
- deleting an endpoint (G9), or the list of endpoints linked to a destination (G8)
- any new npm dependency

## Capabilities

### New Capabilities
- `endpoint-create`: the "New endpoint" action, the form, its field rules, the request and its errors.
- `endpoint-one-time-url`: the dialog that shows the ingest URL once, how it closes, and where the token must never be.
- `endpoint-detail`: loading one endpoint, its header, the enable switch, the masked URL and the recent events.
- `endpoint-settings`: the signature and deduplication cards, and the PATCH rules.
- `endpoint-links`: the linked destinations, adding and removing them.
- `endpoint-revoke`: the confirmation, the revoked state and the conflicts it causes.

### Modified Capabilities
- `project-resources`: only destinations are still created through the API, and the endpoint actions now exist.
- `project-setup-guide`: the endpoint and link steps have an action in the app.
- `app-shell`: the breadcrumb of an endpoint shows its project and its name.
- `name-resolution`: creating, changing or revoking an endpoint refreshes the name index and the filter options.

## Impact

- New:
  - `src/features/endpoints/`: page, dialogs, cards, pure helpers and tests
  - `src/api/hooks/use-endpoints.ts`
  - `src/components/ui/switch.tsx`, added with the shadcn CLI (no dependency)
- Changed:
  - `src/features/projects/`: `ProjectTabs`, the three tabs, `ResourceEmpty`, `SetupGuide` and `use-setup-progress`
  - form error helpers and the row link of P8 move out of `features/projects` so that P9 and P10 share them
  - `src/components/common/CopyButton.tsx`: an optional callback with the result
  - `src/api/query-keys.ts`, `src/routes/router.tsx`, `src/routes/handle.ts`, `src/components/shell/Breadcrumbs.tsx`,
    `src/features/placeholder/screens.tsx`, `docs/ROADMAP.md`
- API calls (no backend changes): `POST /api/v1/projects/{id}/endpoints`, `GET` and `PATCH /api/v1/endpoints/{id}`,
  `POST /api/v1/endpoints/{id}/revoke`, `GET /api/v1/endpoints/{id}/destinations`,
  `PUT` and `DELETE /api/v1/endpoints/{id}/destinations/{destination_id}`, `GET /api/v1/projects/{id}`,
  `GET /api/v1/projects/{id}/destinations`, `GET /api/v1/events?endpoint_id=`.
- Dependencies: none new.
