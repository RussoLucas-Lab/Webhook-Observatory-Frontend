## Context

P0–P10 are done and archived. The roadmap's P11 asks for an audit of states, motion, accessibility and performance, plus the README.
The audit was done while writing this document: by reading the code at `c45090d`, computing contrast from the values in
`src/styles/globals.css`, building the app, and timing large text in headless Chrome. The app itself was not opened in a browser,
so the item marked *(from the code)* needs a look before it is fixed.

### Findings, by impact

| # | Finding | Where | Decision |
|---|---|---|---|
| F1 | No `errorElement` or error boundary anywhere. A render error, or a lazy screen whose file is gone after a deployment (nginx answers 404 for it, by design), shows React Router's default page. | `src/routes/router.tsx:107-128`, `src/App.tsx` | D1 |
| F2 | Text below 4.5:1 and field borders below 3:1. Numbers below. | `src/styles/globals.css`, `common/StatusBadge.tsx:22`, `ui/button.tsx:19` | D2, D3 |
| F3 | Focus ring at 50% (2.4:1) or 40% red (1.8:1). On a primary button, a checked checkbox or a switch that is on, the border is already the accent, so the weak ring is the only sign. Plain links use the base outline, also at 50%. | `ui/button.tsx:7,19`, `checkbox.tsx:13`, `switch.tsx:17`, `radio-group.tsx:28`, `toggle.tsx:9`, `input.tsx:10`, `select.tsx:39`, `textarea.tsx:9`, `tabs.tsx:56`, `globals.css:242` | D4 |
| F4 | Every screen has the same document title. After following a link inside a screen, the focus falls to the body and nothing is announced. | `index.html:6`, `src/components/shell/AppShell.tsx` | D5 |
| F5 | `<main>` is the scroller and is never reset, so a screen opened from far down a list can start scrolled, and Back doesn't restore the position *(from the code)*. | `AppShell.tsx` (`main`) | D5 |
| F6 | No skip link: the sidebar and the top bar come before the content. | `AppShell.tsx` | D5 |
| F7 | Rows added by polls are kept without a limit. Up to 49 per poll merge before the gap notice, about 735 rows a minute, and the whole table renders again on each poll. | `features/events/live-merge.ts:78-86`, `features/deliveries/live-merge.ts:85-126` | D6 |
| F8 | "Show all N lines" and "Show N more" render the rest at once. | `common/TextViewer.tsx:28,49-57`, `common/JsonViewer.tsx:106-107,152-159` | D7 |
| F9 | The reduced-motion rule covers transitions, not animations, and `tw-animate-css` has no rule of its own. | `globals.css` (base layer), used in `ui/dialog.tsx:32,54`, `alert-dialog.tsx:29,51`, `dropdown-menu.tsx:35,223`, `popover.tsx:26`, `select.tsx:65`, `tooltip.tsx:38`, `sheet.tsx:32,57`. Also `animate-pulse` in `events/detail/ReplayDialog.tsx:99` | D8 |
| F10 | Not-found and failed screens have no heading: their titles are `<p>`. | `common/EmptyState.tsx`, `common/ErrorState.tsx`, `features/placeholder/PageNotFound.tsx` | D9 |
| F11 | A focusable `Timestamp` inside a link: two focus stops per row, and nested interactive elements. | `features/endpoints/RecentEvents.tsx:44-50` | D9 |
| F12 | The endpoint switch is `disabled` while saving, which drops the focus. The destination switch already avoids it. | `features/endpoints/EndpointHeader.tsx:33` | D9 |
| F13 | The Live toggle's accessible name changes every second ("Live updated 3s ago"). | `features/live/LiveToggle.tsx:34-35` | D9 |
| F14 | Below 768 px the sidebar is a modal sheet that stays open after choosing a screen. A 1280 px window at 200% zoom is in that range. | `components/shell/AppSidebar.tsx` (`NavItem`) | D9 |
| F15 | Nothing checks that `schema.ts` was generated from the committed `openapi.json`. | `.github/workflows/ci.yml`, `scripts/gen-api.mjs` | D10 |
| F16 | The README has no screenshots, and doesn't say what the app offers nor how to connect. P1 isn't marked as done in the roadmap, and the marks of P4, P5 and P6 are inside the change's name. | `README.md`, `docs/ROADMAP.md:54,110,126,140` | D11 |

### Contrast, measured

WCAG AA needs 4.5:1 for text (all of it is small here) and 3:1 for the parts that identify a control. Columns are the surface behind.
Failing values are in bold.

| Pair | bg | surface | raised | row hover |
|---|---|---|---|---|
| `text-faint` `#6b7078` (help text, captions, chart ticks, `[REDACTED]`, JSON `null`) | **3.93** | **3.85** | **3.73** | **3.61** |
| `text-fainter` `#4a4f57` (line numbers; also decorative separators) | **2.37** | **2.32** | **2.26** | **2.18** |
| Neutral badge, `#6b7078` on its 11% tint | – | **3.51** | **3.38** | **3.25** |
| Dead letter badge, `#f0525e` on its 20% tint | – | **4.40** | **4.25** | **4.08** |
| Red button, same colours | – | **4.40** | **4.25** | – |
| Red button with the pointer over it, 30% tint | – | **3.73** | **3.60** | – |
| Field and checkbox border, `#23272d` | **1.30** | **1.28** | **1.24** | – |
| Focus ring, accent at 50% | **2.39** | **2.40** | **2.40** | – |
| Focus ring of the red button, 40% | **1.78** | **1.79** | **1.80** | – |
| Focus ring, accent at 100% | 6.34 | 6.21 | 6.03 | 5.82 |
| `text-muted` `#8b929c` | 6.23 | 6.10 | 5.93 | 5.73 |
| `link` `#8da2ff` | 8.15 | 7.98 | 7.75 | 7.49 |

These also pass: text (13.8 or more), secondary text (10.0 or more), the other badges (4.63 or more; the lowest is the 11% red on a
hovered row), banners (7.3 or more), the primary button's text (6.34), JSON strings, numbers and booleans (7.0 or more), and the
thumb of a switch that is off (13.07 on its track).

### Large text, measured

Layout only, in headless Chrome on the development machine, with markup like `TextViewer`'s and without React's own work: 2,000 lines
50 ms; 40,000 lines (1 MiB) 1,145 ms and 80,000 elements; 200,000 very short lines (1 MiB) 5,649 ms. A single line of 1 MiB takes
193 ms.

### Already fine: not to be redone

- **States:** every list, detail, dashboard block, card and dialog that loads data has a skeleton, an empty state, and an error with
  Retry and the request id. Details have an invalid-id state and a 404. The retention text is only on events and deliveries, the
  ones it applies to. A failed poll keeps the rows. Unknown addresses show "Page not found" inside the shell.
- **Motion:** pulses, the new-row highlight and the replay spinner are `motion-safe:`, the delivery sheet has its own rule, the
  chart isn't animated, sonner has its own rule, and transitions are covered by the base rule.
- **Forms:** labels, messages tied to their field, and the focus on the first field with an error.
- **Dialogs and sheet:** the focus on opening and on closing, Escape, and fallbacks when the opener is gone.
- **Rows** open with the keyboard. The chart has a table alternative and keyboard tooltips.
- **Polling:** every Live query sets `refetchIntervalInBackground: false`, and the health query relies on the same default. Delivery
  details stop when the delivery is finished. `Countdown` and `Timestamp` share one timer per period.
- **Bundle:** every screen is its own file. The entry is 180 kB of JavaScript (gzip), and Recharts loads only with the dashboard
  (133 kB). Vite warns that the entry is over 500 kB (575 kB before gzip). That needs no action.
- **CI:** types, lint, format, tests, build, and the container with its headers.
- **README:** commands, variables, container and backend commit are correct. `b21b7cd` is still the backend's HEAD, and the running
  API's schema equals the committed one.

### Found and left as is

- "Load more" errors show the message and Retry without the request id. First loads and toasts have it.
- Submit buttons are `disabled` while sending, so after a failure without a field the focus may be lost inside the dialog. The
  error is announced.
- Each Deliveries row has several focus stops, because its links and buttons are separate actions.
- A single very long line isn't cut: 193 ms doesn't justify hiding part of a Raw body.
- The page is blank until the first script has loaded.

## Goals / Non-Goals

**Goals:**
- Fix F1–F16 with the smallest change that does it.
- Keep contrast from getting worse again, with a test.

**Non-Goals:**
- Those of the proposal.
- A complete WCAG certification.

## Decisions

### D1. Error screen in two places

`src/routes/RouteError.tsx` is the `errorElement` of:
- a route without a path that wraps the shell's children, so the sidebar and the top bar stay usable
- the two top-level routes, for an error in the shell itself or in Connect. There it fills the window.

It shows "This screen couldn't be shown", says that the app may have been updated or hit an error, gives the error's message in
monospace, and has "Reload" and "Go to Events". React Router clears the error when the user navigates. One text covers both causes,
because telling a missing file from a crash means matching browser messages, which differ.

*Alternative:* reload without asking when a file is missing. It can loop if the deployment is broken, and it loses unsaved text.

### D2. Contrast: few tokens, all in one place

The values were accepted with Q1–Q4 (2026-12-15), and the specs describe them.

| Token | Before | After | Result |
|---|---|---|---|
| `--wo-text-faint` | `#6b7078` | `#7c828b` | 5.05 bg, 4.95 surface, 4.81 raised, 4.64 hover |
| `--wo-status-neutral` | `#6b7078` | `#868c95` | badge: 4.99 surface, 4.80 raised, 4.61 hover |
| `--wo-syntax-line-number` | alias of `text-fainter` | alias of `text-faint` | as `text-faint` |
| `--wo-border-field` (new) | fields use `border-control`, `#23272d` | `#5f656e` | 3.33 bg, 3.26 surface, 3.17 raised |

- `--wo-text-fainter` stays for the breadcrumb separators, which are decorative.
- `--wo-border-field` replaces `border-input` in `input`, `textarea`, `select`, `checkbox` and `radio-group`. Outline buttons and
  toggles keep `border-control`: their text identifies them.
- Text in `status-dead` on its 20% or 30% tint uses `--wo-banner-danger-fg` (`#ff8a93`), an existing token. That is the strong badge
  in `StatusBadge.tsx` (6.75 surface, 6.51 raised, 6.26 hover) and the `destructive` button (6.75 and 6.51, or 5.71 and 5.52 with the
  pointer over it).
- `docs/DESIGN_HANDOFF.md` §1 gets the new values, so the document and the tokens agree.

### D3. A contrast test

`src/styles/contrast.test.ts` reads `globals.css`, resolves aliases, and checks the pairs of the spec with the WCAG formula. It has
token names and tint percentages, not colours, so the no-hex guard still passes. It can't know which pairs the components use: a new
pair has to be added by hand.

### D4. One focus ring

Most of the app already uses `ring-2 ring-ring`. The shadcn files with a 3 px ring at 50% change to it, the `destructive` button
drops its own focus colours, and the base rule becomes `outline-ring`. The default button, checkbox, radio and switch also get a 2 px
offset in the background colour, so the ring is separate from their accent fill. A field with an error keeps its red border and shows
the same ring.

### D5. Navigation: title, focus, scroll and skip link

- **Crumbs:** the crumb logic of `Breadcrumbs.tsx` moves to a hook, `use-crumbs.ts`, shared with the title.
- **Title:** an effect sets `document.title`, as the spec describes. React 19's `<title>` isn't used, because the browser keeps the
  first one, which is already in `index.html`.
- **Focus:** when the path changes (not the query, so filters, tabs and the sheet don't count), `AppShell` moves the focus to
  `<main tabIndex={-1}>`, unless the new screen already took it. `main` is labelled with the first part of the title, so a screen
  reader says where the user is. The first load doesn't move the focus.
- **Scroll:** a new screen starts at the top. Back and Forward restore the position from a map kept in memory by `location.key`.
  React Router's `ScrollRestoration` only handles the window, and here `main` scrolls.
- **Skip link:** "Skip to content" moves the focus to `main`. It is visible only when focused.

### D6. A limit for rows added by Live

Both `advanceLiveView` functions count the rows shown that came from polls and are in no loaded page. At `LIVE_ROW_LIMIT = 500`, in
`features/live/live-list.ts`, they stop adding rows and set `full`. Later polls still update the rows already shown. The notice takes
the place of the gap notice and uses the existing "Show latest". If both apply, only this one is shown.

In the deliveries list, rows that left a status tab don't count: they aren't on screen and cost only memory.

*Alternatives:* drop the oldest added rows, which leaves a hole above the loaded pages; or restart the list without asking (Q5).

### D7. Reveal in steps

- `JsonViewer`: the state keeps a number per container instead of a flag. Each activation adds 1,000 children.
- `TextViewer`: each activation adds 5,000 lines, about 140 ms of layout at the measured rate.

When the rest fits in one step, the buttons keep today's texts. Copy and Download still give the whole body.

### D8. Reduced motion in the base rule

The base rule also sets `animation-duration: 0.01ms`, `animation-delay: 0s` and `animation-iteration-count: 1`. It doesn't use
`animation: none`, so `animationend` still fires for code that waits for it, such as Radix when it unmounts a dialog. This covers
every current and future animation, including the skeletons, without editing each shadcn file.

The new-row highlight isn't affected: its static background is separate from its `motion-safe:` animation, and a timer removes it.

### D9. Small fixes

- `EmptyState` and `ErrorState` take `heading`, which renders the title as `<h1>` with the same look, and `NotFoundState` passes it
  on. Only full screens set it: blocks, cards and the sheet don't.
- `RecentEvents` uses the pattern of `EventsTable`: the link is the only focus stop, with the UTC time in its tooltip. That link moves
  from `EventsTable.tsx` to `features/events/EventRowLink.tsx`, and both use it.
- The endpoint switch uses `aria-disabled`, as `DestinationHeader.tsx:58-60` does. Its `inFlight` guard already exists.
- `LiveToggle` gets `aria-label="Live"`. The visible text doesn't change.
- `NavItem` calls `setOpenMobile(false)` when activated.

### D10. Offline check of the API types

`node scripts/gen-api.mjs --check` (`npm run check:api`) reads the committed `openapi.json`, generates in memory, and compares with
`src/api/schema.ts` ignoring CRLF. CI runs it after `npm ci`. Tried while writing this: the output is identical to the committed file.

It finds a hand-edited `schema.ts`, a half-committed regeneration, or an update of `openapi-typescript` without regenerating. It
doesn't find a backend that changed. That can't be done without the backend, and `npm run gen:api` followed by `git diff` does it
locally.

### D11. README

It gains a paragraph on what the app does, three screenshots (Q8), a "First run" section (start the backend, open the app, enter the
URL and the API key, create a project), and `check:api` in the commands. The rest stays.

## Risks / Trade-offs

- [The lighter neutral tone is close to the pending tone, `#8b929c`] → every badge has its own icon and text, and the chart's
  "Other" and "Pending" series have a legend. Look at both in the apply.
- [Lighter field borders are the most visible change] → accepted in Q4; the new token can be reverted alone.
- [Moving the focus on navigation can fight with a screen or dialog that sets its own] → it is skipped when the focus is already
  inside `main` or in a dialog. A test covers creating a project, which closes a dialog and navigates.
- [Editing shadcn files makes later updates harder] → they are already project code, and the edits are class names.
- [At the limit, a screen left open stops showing new events] → the notice says so. Q5 has the alternative.
- [Tests that use the old button texts break] → they are updated in the same group.

## Migration Plan

Frontend only, without data or API changes. Each task group stands alone and can be reverted alone.

## Open Questions

All resolved on 2026-12-15 with the recommended defaults, which the specs describe.

- **Q1 (RESOLVED: recommended default accepted). Lighter faint text?** `--wo-text-faint` is a Claude Design value, and it fails AA on every surface (3.61–3.93).
  - *Recommended default:* `#6b7078` → `#7c828b` (4.64–5.05). Line numbers use it too, instead of `#4a4f57` (2.18–2.37).
  - *Alternative:* use `text-muted` (`#8b929c`) for help text and keep faint for captions. It leaves captions failing.
- **Q2 (RESOLVED: recommended default accepted). Lighter neutral status?** The "Cancelled" and "No deliveries" badges are at 3.25–3.51.
  - *Recommended default:* `--wo-status-neutral` `#6b7078` → `#868c95` (4.61–4.99). It ends up near pending, `#8b929c`.
  - *Alternative:* keep the tone for border and tint, and use `text-muted` (`#8b929c`) for the icon and label.
- **Q3 (RESOLVED: recommended default accepted). Lighter red on a red tint?** The "Dead letter" badge is at 4.08–4.40 and the red button at 3.60–4.40.
  - *Recommended default:* the text uses the existing `#ff8a93` instead of `#f0525e` (5.52–6.75). `--wo-status-dead` doesn't change.
  - *Alternative:* keep the red and lower the badge's tint from 20% to 11% (4.63–4.98). "Dead letter" no longer stands out from
    "Failed", and the button still needs a change.
- **Q4 (RESOLVED: recommended default accepted). Visible field borders?** They are at 1.24–1.30, and AA asks for 3:1.
  - *Recommended default:* a new token, `#5f656e` (3.17–3.33), only for text fields, selects, checkboxes and radios.
  - *Alternative:* only for checkboxes and radios, and accept the failure in text fields and selects.
- **Q5 (RESOLVED: recommended default accepted). What happens after 500 rows added by Live?**
  - *Recommended default:* stop adding, with a notice and "Show latest" (D6). Nothing moves without the user.
  - *Alternative:* restart from the first page without asking when the list is scrolled to the top, and show the notice otherwise.
    Better for a screen left on a wall, but it needs scroll tracking and drops the pages loaded.
- **Q6 (RESOLVED: recommended default accepted). Should leaving a form with unsaved changes ask first?** Postponed here by `destinations` (its Q5).
  - *Recommended default:* no, in every form. The forms are short, dialogs already ignore clicks outside, and the one thing that
    can't be recovered, the one-time URL, already has a guard.
  - *Alternative:* a "Discard changes?" dialog with `useBlocker` in the two forms that live in a page: destination settings and
    project edit.
- **Q7 (RESOLVED: recommended default accepted). Where does the focus go after navigating?**
  - *Recommended default:* to `main`, labelled with the screen's name (D5).
  - *Alternative:* leave the focus alone and announce the title in a live region. After following a link in a row, the focus would
    still be lost.
- **Q8 (RESOLVED: recommended default accepted). Screenshots for the README?**
  - *Recommended default:* three PNG files in `docs/screenshots/` (Events, a delivery with its attempts, Dashboard) at 1280 × 800,
    taken in the apply from the local stack with made-up data, without API keys or real hosts. If no browser can be automated, the
    user takes them and the task stays open.
  - *Alternative:* no screenshots.
- **Q9 (RESOLVED: recommended default accepted). A library for accessibility tests or for long lists?**
  - *Recommended default:* none. The contrast test covers the largest finding, and the limits of D6 and D7 make virtualisation
    unnecessary.
  - *Alternative:* `vitest-axe` as a development dependency. In jsdom it can't check contrast or whether the focus is visible.

### Source notes

- Claude Design fixes `#6b7078` and `#23272d` (`docs/DESIGN_HANDOFF.md` §1), while `CLAUDE.md` asks for sufficient contrast on dark
  surfaces. Both can't be met, hence Q1, Q2 and Q4.
- The complete Content-Security-Policy postponed by `containerize-frontend` isn't part of P11: the API address is chosen at run time.
