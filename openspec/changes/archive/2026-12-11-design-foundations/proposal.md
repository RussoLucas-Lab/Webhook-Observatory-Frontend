## Why

Every screen in the roadmap (P2–P10) renders the same statuses, ids, timestamps, HTTP codes and empty/error states.
If each screen styles these ad hoc we get drift in colour, labels and domain rules (paused, recovered, terminal,
cancellable). P1 builds the design tokens, the status/format logic and the reusable atoms once, tested, before any
data-driven screen exists.

## What Changes

- Replace the neutral shadcn palette in `src/styles/globals.css` with the Webhook Observatory tokens from
  `docs/DESIGN_HANDOFF.md` §1: surfaces, borders, text levels, accent/link, a status token set (succeeded, dead,
  retry, processing, pending, paused, neutral), banner sets (danger, warning, paused, info), replay tag, radii,
  `wo-pulse` motion with `prefers-reduced-motion`. shadcn variables (`--background`, `--card`, `--primary`, …) are
  mapped onto these tokens. Still dark-only, a single `:root` set.
- Load Geist and Geist Mono self-hosted via `@fontsource/geist-sans` and `@fontsource/geist-mono` (decision 4),
  13 px base text.
- Add `src/lib/status.ts`: one typed map for every status kind (delivery, attempt, endpoint, destination, event
  rollup, derived paused) → tone token, lucide icon, label, pulse/strong flags; `isPaused`, `isRecovered`,
  `isTerminal`, `canCancel`; a safe fallback for unknown values. Enums come from the generated `src/api/schema.ts`.
- Add `src/lib/format.ts`: bytes, millisecond durations, relative time, absolute UTC, countdown, short id, HTTP
  status class. Pure functions with an injectable "now".
- Add atoms in `src/components/common`: `StatusBadge`, `IdChip`, `Timestamp`, `Countdown`, `HttpStatus`,
  `ErrorCodeChip`, `RedactedValue`, `ReplayTag`, `RecoveredMarker`, `DeliveryRatio`, `KeyValueTable`, `EmptyState`,
  `ErrorState`, `NotFoundState`, `Banner`, `SectionCard`, `MetaGrid`, `SegmentedControl`, skeleton helpers.
- Add shadcn primitives through the shadcn CLI as the atoms need them (Badge, Tooltip, Skeleton, Tabs, Dialog,
  Sheet, Input, Select, ToggleGroup).
- Add a dev-only `/_foundations` route mirroring the prototype's Foundations page (excluded from production
  routing).
- Unit tests for every status value + unknown, the derivations and every formatter; light component tests for the
  key atoms.

Out of scope (P2 `api-client-and-shell` and later): API client, `ApiError`/problem parsing, Connect, app shell and
sidebar, toasts (`sonner`), data fetching, polling, name resolution, `JsonViewer`/`BodyViewer`, `FilterBar`,
`LoadMore`, `DataTable`, `AttemptTimeline`, `ConfirmDialog`, `OneTimeSecretDialog`. `ErrorState` takes plain props
(title, detail, request id, retry) so P2 can feed it from `ApiError` without this change depending on it.

## Capabilities

### New Capabilities

- `design-tokens`: CSS variable token set (surfaces, borders, text, accent, status, banners, radii, motion), its
  mapping to shadcn/Tailwind, dark-only, self-hosted Geist fonts.
- `status-system`: the single status map and the domain derivations (paused, recovered, terminal, cancellable) with
  unknown-value fallback.
- `value-formatting`: pure formatters for bytes, durations, relative/absolute time, countdowns, short ids and HTTP
  status classes.
- `ui-atoms`: reusable presentational components in `src/components/common` (badges, inline atoms, state
  components, layout atoms, skeletons) and the dev-only Foundations page.

### Modified Capabilities

(none; `app-bootstrap`, `dev-toolchain` and `api-types` requirements are unchanged. The placeholder page keeps
working on the new tokens.)

## Impact

- **Code:** `src/styles/globals.css` (rewritten token layer), `src/main.tsx` (font imports), new `src/lib/status.ts`,
  `src/lib/format.ts`, `src/components/common/*`, new `src/components/ui/*` from the shadcn CLI,
  `src/routes/router.tsx` (dev-only route), `src/features/foundations/*`.
- **Dependencies (already approved in CLAUDE.md / decision 4–6, not yet installed):** `@fontsource/geist-sans`,
  `@fontsource/geist-mono`. shadcn CLI may pull Radix parts already covered by the installed `radix-ui` package. No
  unapproved dependency is proposed.
- **APIs:** none called. Types only, from `src/api/schema.ts`.
- **Risk:** re-mapping shadcn variables changes the look of the existing `Button` and placeholder page; acceptable,
  the placeholder test checks text, not colour.
