## 0. Preconditions

- [x] 0.1 `read-only-access` is archived, and the backend's `add-demo-mode` is merged to `main`
- [x] 0.2 Lucas has answered "Decisions for Lucas"; update spec and design first if an answer differs from the recommendation

## 1. Types and errors

- [x] 1.1 `npm run gen:api` against a backend with `DEMO_MODE=true`; `README.md` with the commit and the mode (D10)
- [x] 1.2 `ApiError.retryAfter` (D6), with tests: seconds, missing, a date, garbage

## 2. Configuration

- [x] 2.1 `config.ts` (D1), `vite-env.d.ts`, `.env.example`
- [x] 2.2 Tests of `readDemoConfig` and `useIsDemo`; a build without the key has no demo text

## 3. Entering the demo

- [x] 3.1 `DemoEntry.tsx` (D2), with fake timers in its tests: ready, hanging, failing and then ready, 503, 3 minutes, "Try again"
- [x] 3.2 Tests: pressed before the server is ready; a key that answers `admin` and one that answers 401 don't get in; a deep link is kept; nothing in `localStorage`
- [x] 3.3 `ConnectPage.tsx` (D3): the form behind its button, open after a rejection, no health line while closed
- [x] 3.4 The existing Connect tests pass without a demo config

## 4. Demo webhooks

- [x] 4.1 `DemoMenu.tsx` (D5) and its place in `TopBar.tsx`
- [x] 4.2 Tests: each scenario's body, one request at a time, navigation, Live turned on, the 429 texts, a 503, not shown outside the demo, shown to the admin

## 5. Shell

- [x] 5.1 Banner and health indicator of a sleeping demo (D4)
- [x] 5.2 Failed active queries are requested again when the API comes back (D4), with a test on Projects
- [x] 5.3 Top bar below 768 px (D7); check 360, 390 and 768 px in a browser, with and without the demo

## 6. Hosting

- [x] 6.1 `public/_headers` and the test that compares it with `docker/security-headers.conf` (D8)
- [x] 6.2 `public/assets/404.html`; the container's smoke test still passes
- [x] 6.3 `docs/DEPLOYMENT.md` (D9)

## 7. Finish

- [x] 7.1 `typecheck`, `lint`, `format:check`, `test` and `build` pass
- [x] 7.2 By hand against a local demo backend: start with the server off, the three scenarios, stop the server during a session
- [x] 7.3 `README.md` (live demo link, the two variables), `CLAUDE.md` (demo rules), `docs/ROADMAP.md` (P13)
- [x] 7.4 `openspec validate public-demo --strict` passes; show Lucas the diff summary before archiving

## 8. After the first deployment

- [ ] 8.1 Run the checklist of `docs/DEPLOYMENT.md`, and correct the guide and the waiting texts with what it shows
