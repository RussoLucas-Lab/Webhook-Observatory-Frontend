Groups are in order of impact, and each one can be reviewed and reverted alone. Q1–Q9 in `design.md` are resolved with the recommended defaults.

## 1. Error screen (F1)

- [x] 1.1 `src/routes/RouteError.tsx` (D1): heading, text, the error's message, "Reload" and "Go to Events"
- [x] 1.2 `src/routes/router.tsx`: a route without a path around the shell's children, with `errorElement`, and the same element on
  the two top-level routes
- [x] 1.3 Tests: a screen that throws (the shell stays, navigating leaves the error), a `lazy` that rejects, a shell that throws,
  "Reload"

## 2. Contrast (F2, Q1–Q4)

- [x] 2.1 `src/styles/globals.css` (D2): `--wo-text-faint`, `--wo-status-neutral`, `--wo-syntax-line-number`, and the new
  `--wo-border-field` with its Tailwind colour
- [x] 2.2 `border-border-field` instead of `border-input` in `ui/input.tsx`, `textarea.tsx`, `select.tsx`, `checkbox.tsx` and
  `radio-group.tsx`
- [x] 2.3 `text-banner-danger-fg` on the strong badge (`common/StatusBadge.tsx:22`) and on the `destructive` button
  (`ui/button.tsx:19`)
- [x] 2.4 `src/styles/contrast.test.ts` (D3), with the pairs of the spec. See it fail with the old values first
- [x] 2.5 `docs/DESIGN_HANDOFF.md` §1: the new values, and why they differ from the prototype. Show the new token on
  `FoundationsPage.tsx`

## 3. Focus rings (F3)

- [x] 3.1 `ring-2 ring-ring` (D4) in `ui/button.tsx`, `input`, `textarea`, `select`, `checkbox`, `radio-group`, `switch`, `toggle`
  and `tabs`. Remove the `destructive` button's own focus colours
- [x] 3.2 The 2 px offset on the default button, checkbox, radio and switch. Check that nothing with `overflow-hidden` cuts it
- [x] 3.3 `outline-ring` in the base rule of `globals.css`
- [x] 3.4 Check that a field with an error and the focus shows the error border and the accent ring

## 4. Moving between screens (F4, F5, F6)

- [x] 4.1 Open the app and confirm F5: scroll a long list, open a detail, go back. If it doesn't happen, drop 4.4 and say so
- [x] 4.2 Move the crumb logic of `shell/Breadcrumbs.tsx` to `shell/use-crumbs.ts`, without changing what it shows
- [x] 4.3 Document title from the crumbs (D5), also on Connect and "Page not found"
- [x] 4.4 Scroll of `main`: top on a new path, restored on Back and Forward
- [x] 4.5 Focus on `main` when the path changes, with its label and its exceptions
- [x] 4.6 "Skip to content" as the first element of `AppShell.tsx`
- [x] 4.7 Tests: titles (list, id, name, not found, sheet open), focus (link, filter, first load, project creation), scroll, skip
  link

## 5. Limit of Live rows (F7, Q5)

- [x] 5.1 `LIVE_ROW_LIMIT` in `features/live/live-list.ts`, and `full` in `features/events/live-merge.ts` (D6)
- [x] 5.2 The same in `features/deliveries/live-merge.ts`, without counting rows that left
- [x] 5.3 The notice in `EventsList.tsx` and `DeliveriesPage.tsx`, in the place of the gap notice
- [x] 5.4 Tests of both helpers: at the limit, updates at the limit, loaded pages don't count, rows that left, gap and limit
  together. One test of the notice and "Show latest" in each list

## 6. Large bodies (F8)

- [x] 6.1 `common/JsonViewer.tsx` (D7): a number per container, 1,000 more each time
- [x] 6.2 `common/TextViewer.tsx`: 5,000 more lines each time
- [x] 6.3 Tests: the steps and texts of the specs, a different body starts again, Copy gives the whole body

## 7. Reduced motion (F9)

- [x] 7.1 Animations in the base rule of `globals.css` (D8)
- [x] 7.2 With reduced motion on in the browser: a dialog, a menu, a select, a tooltip, the sheet and the narrow sidebar appear and
  disappear at once and are removed, skeletons are static, and new rows still show their highlight

## 8. Small accessibility fixes (F10–F14)

- [x] 8.1 `heading` in `EmptyState`, `ErrorState` and `NotFoundState` (D9). Set it on `PageNotFound` and on the invalid-id, 404 and
  error states of the event, delivery (not in the sheet), project, endpoint and destination screens
- [x] 8.2 `features/events/EventRowLink.tsx`, taken from `EventsTable.tsx`, and used in `RecentEvents.tsx`
- [x] 8.3 `EndpointHeader.tsx:33`: `aria-disabled` instead of `disabled`
- [x] 8.4 `LiveToggle.tsx`: `aria-label="Live"`
- [x] 8.5 `AppSidebar.tsx`: `NavItem` closes the narrow sidebar
- [x] 8.6 Tests: level 1 headings (screen, block, sheet), one Tab per recent event, the switch's focus with `heldResponse`, the
  toggle's name, the sidebar with a narrow `matchMedia`

## 9. API types check (F15)

- [x] 9.1 `--check` in `scripts/gen-api.mjs` (D10), and the `check:api` script
- [x] 9.2 A step in the `check` job of `.github/workflows/ci.yml`, after `npm ci`
- [x] 9.3 Try it with the backend stopped, with a line of `schema.ts` changed, and restore the file

## 10. Docs (F16, Q8)

- [x] 10.1 `README.md` (D11): what the app does, "First run", `check:api`. Check that the backend commit is still the one it names
- [x] 10.2 `docs/screenshots/`: Events, a delivery with its attempts, Dashboard, after groups 2 and 3. No API key or real host in
  them
- [x] 10.3 `docs/ROADMAP.md`: mark P1 as done, and write the marks of P4, P5 and P6 like the others

## 11. Verify

- [x] 11.1 `npm run check:api`, `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` pass. Format only the files
  this change touches, and check them with `prettier --check --end-of-line auto`
- [x] 11.2 Keyboard only, against the running backend: skip link, open an event, replay it, go back, open a delivery in the sheet,
  close it, create a project. The focus is always visible and never lost
- [x] 11.3 Look at every screen with the new colours at 1280 px. In particular: "Cancelled" next to "Pending", "Dead letter" next to
  "Failed", the chart's legend, forms, and help text
- [x] 11.4 At 640 px wide (200% zoom): the sidebar closes after choosing a screen, and no dialog is cut
- [x] 11.5 Send more than 500 webhooks with Live on and less than 50 per poll: the notice appears, and "Show latest" restarts
- [x] 11.6 A body of about 1 MiB with many lines: Raw and the tree reveal in steps without freezing, and Copy gives all of it
- [x] 11.7 In the container: open the app, rebuild it with a changed screen and start it again, and open a screen not visited yet. The
  error screen appears, and "Reload" fixes it
- [x] 11.8 `docs/ROADMAP.md`: mark P11 as done
