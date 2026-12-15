## Why

The app is going to be public as part of a portfolio. Today a visitor lands on a form that asks for a URL and a key they don't have.
Someone with two minutes should get in with one click, see the pipeline work, and understand the wait when the free server is asleep.

It needs `read-only-access` (the previous change) and a backend with `DEMO_MODE=true` (backend change `add-demo-mode`).

## What Changes

- **Demo configuration:** a build with `VITE_DEMO_API_KEY` and `VITE_API_BASE_URL` is a demo build. Without the key, the app is
  the same as today.
- **Connect, in a demo build:** a "Try the live demo" button that signs in with the read-only key. The current form is behind
  "Connect to your own instance".
- **Sleeping server:** opening Connect already wakes the server. The screen explains the wait (about a minute), and goes in by itself when the
  server answers. If it sleeps again later, the shell says so instead of "API unreachable", and the screens recover by themselves.
- **"Send demo webhook"** in the top bar, with the three scenarios of the backend. Choosing one opens the new event, where the
  retries can be followed live.
- **Demo limits:** a 429 says how long to wait.
- **Phones:** the top bar fits from 360 px. With the new controls it needs 600 px otherwise, and a portfolio link is often opened on
  a phone.
- **Hosting on Cloudflare Pages:** security headers and real 404s for missing assets, plus `docs/DEPLOYMENT.md`.

Non-goals:
- a separate repository, branch or copy of the app for the demo
- sending custom payloads, or any write other than the three scenarios
- analytics, cookies, a custom domain, or a link preview image
- changing the container image, which stays a normal build
- any new npm dependency

## Capabilities

### New Capabilities
- `public-demo`: the demo build, entering the demo, waking the server, the demo webhooks and their limits.
- `static-hosting`: what a static host needs: headers, missing assets, and the deployment guide.

### Modified Capabilities
- `connect-screen`: in a demo build the form is behind a button.
- `app-shell`: the banner of a sleeping demo server, recovery after an outage, and the top bar on narrow windows.
- `api-client`: `ApiError` has the wait of a 429.
- `api-types`: the schema is generated from a backend in demo mode.

## Impact

- New: `src/features/demo/` (config, entry, menu), `public/_headers`, `public/assets/404.html`, `docs/DEPLOYMENT.md`.
- Changed: `ConnectPage.tsx`, `TopBar.tsx`, `AppShell.tsx`, `HealthIndicator.tsx`, `LiveToggle.tsx`, `Breadcrumbs.tsx`,
  `errors.ts`, `problem.ts`, `vite-env.d.ts`, `.env.example`, `openapi.json`, `schema.ts`, `README.md`, `CLAUDE.md`, `docs/ROADMAP.md`.
- API: `POST /demo/webhooks`, `GET /api/v1/access`, `GET /health`.

## Decisions for Lucas

1. **What does a visitor see first?**
   - A. Connect, with the "Try the live demo" button.
   - B. Straight into the demo.
   - **Recommendation: A.** The server can need a minute to wake up, and that wait needs a place that explains it. It also says what
     the project is before showing tables.

2. **What happens after sending a demo webhook?**
   - A. The app opens the new event.
   - B. It stays where it is and shows a toast with a link.
   - **Recommendation: A.** The event screen shows the retries and the countdown live, which is what the project is about.

3. **Where is "Send demo webhook"?**
   - A. In the top bar, on every screen.
   - B. Only on the Events screen.
   - **Recommendation: A.** It is the main thing to do in the demo, and a visitor can be on any screen when they want to try it.
