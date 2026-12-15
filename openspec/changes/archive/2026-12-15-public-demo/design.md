## Context

Facts about the backend, from its `feat/add-demo-mode` branch (`3872ab2`):
- `POST /demo/webhooks` takes `{ "scenario": "success" | "recovers" | "dead_letter" }`, needs no key, and answers 202 with `event_id`.
- 429 has `Retry-After` in seconds, readable from the browser: up to 60 for the limit per address (10 a minute), and up to 3600 for
  the one shared by everybody (60 an hour). Other requests are limited to 240 a minute per address.
- 503 means that the demo data isn't there. These routes exist, and are in the OpenAPI document, only with `DEMO_MODE=true`.
- The first request after a sleep waits for the container, the migrations and the seed. Render documents about a minute.

Measured in a browser against that branch: the busiest screen (dashboard) sends about 33 requests a minute, far from the 240.

## Goals / Non-Goals

**Goals:** one click to get in; a wait that is explained; one code base, where the demo is configuration.

**Non-Goals:** see the proposal.

## Decisions

**D1. Configuration.** `src/features/demo/config.ts` is the only place that reads the variables.
- `readDemoConfig(env)` returns `{ baseUrl, apiKey }`, or `null` when the key is empty or the URL is missing or not http(s). It is a
  pure function, so tests don't need a build.
- `useIsDemo()`: there is a demo config and the session's base URL is the demo's. It doesn't look at the key, so Lucas sees the
  demo controls too when he signs in there with the admin key.
- Everything in a `VITE_` variable is public. `.env.example` and the deployment guide say so next to the key.

**D2. Entering.** `DemoEntry`, at the top of Connect:
1. It polls `GET /health` of the demo from the moment Connect opens: again 5 s after a failure, and no more once it answers 200. This
   also wakes the server before anyone clicks.
2. The button can be pressed at any time. If the server isn't ready, it says "Starting the demo server…" and goes on by itself.
3. Then `GET /api/v1/access` with the demo key. **Only `read_only` gets in.** With `admin` the demo refuses to open, because it
   means that the admin key was put in the public build by mistake.
4. The session is saved without "Remember", and the user goes to the requested location or to `/events`.

A request can also hang while the container starts, instead of failing. That is why the text changes after 3 s of waiting and not
only after an error. A 503 of `/health` counts as "not ready": the database may be waking up too.

| State | Text under the button |
|---|---|
| Ready | No sign-up. Read-only, with generated data. |
| First 3 s | Checking the demo server… |
| Waiting | The demo server sleeps when nobody uses it. Waking it up takes about a minute. |
| 3 minutes without an answer | The demo isn't available right now. + "Try again" and a link to the repository |

The last one also covers a rejected or a wrong key, without the 3 minutes. The text is a status region.

**D3. Connect.** In a demo build the form starts closed, behind "Connect to your own instance" (`aria-expanded`). Its health line is
mounted only when it is open: otherwise it would say "API unreachable" in red next to "waking up". It starts open after a rejected
session, so that its message is seen. The description loses "Connect to your instance."

**D4. The server sleeps during a session.** Render stops it after 15 minutes without requests, for example with the tab hidden.
- The banner of the shell says "The demo server is waking up" when `useIsDemo()`, and the health indicator "Waking up".
- When the API is reachable again, the active queries that failed are requested again. Today a screen that doesn't poll, such as
  Projects, stays in its error state until "Retry". This applies to every session, not only to the demo.

**D5. `DemoMenu`.** In `TopBar`, when `useIsDemo()`. A primary button that opens a menu:

| Item | Text | Scenario |
|---|---|---|
| Delivered at once | The destination answers 200. | `success` |
| Fails, then recovers | Two 503s, then a 200. About 15 s. | `recovers` |
| Ends as dead letter | Three 503s. About 15 s. | `dead_letter` |

- One request at a time: the button is `aria-disabled` while it runs. On 202 it goes to `/events/{event_id}`.
- It isn't a `WriteButton`: it is the one write that a read-only session can do.
- The event screen already polls every 2 s while a delivery is open, but only with Live on. If Live is paused, the menu turns it on.

**D6. 429.** `ApiError` gets `retryAfter: number | null`, from a `Retry-After` in whole seconds; anything else is `null`. The menu
shows its own toast: "Too many demo webhooks. Try again in 40 s." or "… in 23 min.", rounded up. Without a value, the API's `detail`.
Every other error uses the normal toast. A 429 is still not retried.

**D7. Top bar below 768 px.** The demo button shows only its icon, with its name for screen readers. The health indicator shows only
its dot, also with its text for screen readers. Live drops "updated … ago". The breadcrumb stays on one line and is cut with an
ellipsis. "Read-only" stays, since there it is the only explanation.

**D8. Cloudflare Pages.** It doesn't use our nginx, so what `docker/` does has to be done again:
- `public/_headers` repeats `docker/security-headers.conf`. A test compares both files, so they can't drift apart.
- Pages serves `index.html` for unknown paths as long as there is no `404.html` at the root, so deep links work. A missing file under
  `/assets/` must be a real 404, not a page: `public/assets/404.html` does that.
- No long `Cache-Control` for `/assets/`: the default of Pages revalidates with an ETag, which is cheap and can't go stale.

**D9. `docs/DEPLOYMENT.md`.** Project settings (`npm run build`, `dist`, Node 22), the two variables, and:
- the backend's `CORS_ORIGINS` is exactly the production origin, without a trailing slash
- the variables are baked in: changing one needs a new deployment
- previews of other branches are public but have another origin, so they can't call the API; that is fine
- rotating the read-only key: change it on both sides, then redeploy this app

And a checklist for the deployed site: search the bundle for the admin key; the headers; a deep link; a missing asset; the first visit after
20 minutes of sleep, timed; the three scenarios; the 11th webhook in a minute; a phone.

**D10. Types.** `openapi.json` is generated from a backend with `DEMO_MODE=true`, which adds the demo routes and a 429 on almost every
operation. `README.md` says so next to the commit, because a normal backend would produce a diff.

## Risks / Trade-offs

- [How Render answers a browser while it starts isn't known: it may hold the request or fail it] → D2 handles both. Time it on the
  real deployment and adjust the texts.
- [A visible tab keeps the server awake and uses the monthly quota] → hidden tabs don't poll. Accepted; pausing Live after some time
  without activity is a possible future change.
- [The read-only key can be read in the bundle] → intended. The API limits what it can do, and D2 refuses an admin key.
- [The demo is down when a quota runs out] → the last state of D2 links to the repository, whose README has a recording.

## Prototype

Built on a throwaway copy against the backend branch, in a real browser: with the server off, the button waited and the app went in by
itself 5 s after the server was started; "Fails, then recovers" showed the retries and ended as succeeded; the key was only in
`sessionStorage`. At 390 px the top bar needed 600 px, which is why D7 exists.
