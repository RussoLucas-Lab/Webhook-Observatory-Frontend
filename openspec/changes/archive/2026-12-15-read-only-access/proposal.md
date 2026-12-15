## Why

The backend has an optional read-only key (`4afcf77`, `add-read-only-access`), meant to be shared on a public instance. The UI
doesn't know about it: every button looks available, and a visitor finds out with a 403 toast, sometimes after filling in a whole
form. `GET /api/v1/access` now tells which kind of key it is, so the app can show it from the start.

This is the first of two changes before the public deployment. The second one, `public-demo`, builds on it.

## What Changes

- **Connect** validates the key with `GET /api/v1/access` instead of `GET /api/v1/projects?limit=1`, and the session remembers the
  answer: `admin` or `read_only`.
- **Read-only session:** every control that writes is visible but disabled, and says why on hover and on focus. No form or
  confirmation dialog can be opened.
- **Top bar:** a "Read-only" label while the session is read-only.
- **With the admin key nothing changes**, and sessions saved before this change keep working as admin.
- Types regenerated from the backend (`npm run gen:api`).

Non-goals:
- the demo button, the demo webhooks and the deployment (`public-demo`)
- hiding any data: the read-only key can read everything
- enforcing permissions in the browser: the API does that, and its 403 toast stays as the safety net
- any new npm dependency

## Capabilities

### New Capabilities
- `read-only-access`: what a read-only session disables, how it is explained, and what keeps working.

### Modified Capabilities
- `session`: the session also holds the access of the key.
- `connect-screen`: the key is validated with `GET /api/v1/access`.
- `app-shell`: the top bar shows a label in a read-only session.

## Impact

- New: `src/features/session/write-access.tsx` (`useReadOnly`, `WriteButton`, `WriteSwitch`) and its tests.
- Changed: `session-store.ts`, `ConnectPage.tsx`, `TopBar.tsx`, and the 16 components listed in D4 of the design.
- `openapi.json`, `src/api/schema.ts`, `README.md` (backend commit), `CLAUDE.md` (how a key is validated), `docs/ROADMAP.md`.
- API: needs a backend at `4afcf77` or later. An older one answers 404 to `/access`, and Connect shows that error.

## Decisions for Lucas

1. **Disable the write actions or hide them?**
   - A. Disabled, with the reason in a tooltip.
   - B. Hidden.
   - **Recommendation: A.** Someone looking at a portfolio should see that replay, cancel and revoke exist. Hiding them makes the
     app look unfinished.

2. **Where does the app keep the access?**
   - A. In the session, asked once on Connect.
   - B. In a query that runs on every load.
   - **Recommendation: A.** It is known before the first screen renders, so buttons don't flicker. A key doesn't change its kind.
     If it ever did, the API would still answer 403.
