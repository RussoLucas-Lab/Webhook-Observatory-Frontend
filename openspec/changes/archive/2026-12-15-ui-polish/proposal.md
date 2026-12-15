## Why

Every screen of v1 is built. This is the last phase (P11): fix what an audit of the whole app found, and finish the README. Most
things the roadmap lists are already right, so this change only touches what the audit proved wrong. The findings, with file, line
and measurement, are in `design.md`.

## What Changes

In order of impact on the user:

- **Crashes and failed screen loads:** today a render error, or a screen file that is gone after a new deployment, shows React
  Router's default error page. It becomes a screen of the app, inside the shell, with "Reload" and "Go to Events".
- **Contrast:** four groups of text are below WCAG AA (4.5:1): help text and line numbers, the "Cancelled" and "No deliveries"
  badges, the "Dead letter" badge, and the red confirm button. The borders of text fields and checkboxes are at 1.3:1, with 3:1
  needed. Fixing them changes design values, accepted in Q1–Q4 of `design.md`.
- **Focus rings:** one ring for every control, the accent at full strength. Today the shared button, checkbox, switch and toggle
  use half strength (2.4:1), and the red button 1.8:1.
- **Moving between screens:** each screen has its own document title, the focus and the scroll start at the top of a new screen,
  Back returns to the previous scroll position, and a skip link jumps over the sidebar.
- **Long Live sessions:** the Events and Deliveries lists keep every row that polls bring, without a limit. After 500 new rows they
  stop adding more and offer "Show latest".
- **Large bodies:** "Show all N lines" and "Show N more" render everything at once (1.1 s of layout for 40,000 lines, 5.6 s for
  200,000). They reveal in steps.
- **Reduced motion:** dialogs, menus, tooltips and the mobile sidebar still zoom, slide and fade. They stop.
- **Smaller accessibility fixes:** a heading on error and not-found screens, one focus stop per row in an endpoint's recent events,
  the endpoint switch keeps the focus while saving, a fixed name for the Live toggle, and the narrow-window sidebar closes after
  choosing a screen.
- **Tooling and docs:** a check that `schema.ts` matches the committed `openapi.json`, run in CI without the backend. README with
  a short introduction, how to connect, and screenshots. `docs/ROADMAP.md` up to date.

Non-goals:
- what needs backend work: G7, G8, G11, G12, G13, G14, G15, G16, G17 and G21
- new features or a visual redesign
- a check against the live backend's schema in CI: the backend is another repository, and this one must build without it
- a warning before leaving a form with unsaved changes (Q6)
- any new npm dependency (Q9)
- what the audit found to be right: see "Already fine" in `design.md`

## Capabilities

### New Capabilities

None. Every finding belongs to an existing capability.

### Modified Capabilities
- `app-shell`: new requirements for the error screen, document titles, focus and scroll on navigation, skip link, headings, the
  Live toggle's name and the narrow sidebar.
- `design-tokens`: the values of the faint and neutral tones, a token for field borders, line numbers, a contrast rule, and reduced
  motion for every animation.
- `ui-atoms`: the strong status badge, the focus ring, and stepped reveal in `JsonViewer` and `TextViewer`.
- `event-body-viewer`: large bodies reveal in steps.
- `events-list`: a limit for rows added by Live.
- `deliveries-list`: the same limit.
- `endpoint-detail`: the switch keeps the focus, and recent events have one focus stop per row.
- `dev-toolchain`: the offline check of the generated API types.

## Impact

- **Code:** `src/styles/globals.css`, `src/routes/`, `src/components/{shell,common,ui}`, both `live-merge.ts` files with their
  lists, `src/features/endpoints`, and the not-found and error states of the detail screens. No API call changes.
- **Visible changes:** some greys and field borders are lighter, and red text on a red tint is lighter. The layout stays.
- **Tooling:** `scripts/gen-api.mjs`, `package.json` (one script), `.github/workflows/ci.yml` (one step).
- **Docs:** `README.md`, `docs/ROADMAP.md`, `docs/DESIGN_HANDOFF.md` (token values), `docs/screenshots/`.
- **Dependencies:** none.
