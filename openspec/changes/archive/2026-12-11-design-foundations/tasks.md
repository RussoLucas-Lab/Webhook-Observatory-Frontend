## 0. Pre-flight (needs Lucas)

- [x] 0.1 Get answers to the open questions in `design.md` (info banner colours, 1xx/3xx colour, unknown status in `isTerminal`/`canCancel`, `DeliveryRatio` meaning). Tasks below assume the proposed answers
- [x] 0.2 Record the starting state: `git status` clean, `npm run typecheck`, `lint`, `test` pass; confirm no Inter / `@fontsource-variable/*` remnants in `package.json`, `src/`, `index.html` (none found at proposal time)

## 1. Tokens and fonts (increment 1)

- [x] 1.1 `npm install @fontsource/geist-sans @fontsource/geist-mono` (approved, decision 4); read the installed CSS to confirm the `font-family` names and available weights; verify no other dependency was added
- [x] 1.2 Import Geist 400/500/600 and Geist Mono 400/500 in `src/main.tsx` before `globals.css`
- [x] 1.3 Rewrite the `:root` block of `src/styles/globals.css` with the `--wo-*` tokens (surfaces, borders, text levels, accent/link, status tones incl. neutral, banner danger/warning/paused/info, replay) per design D1; this is the only place hex values live
- [x] 1.4 Re-point every shadcn variable (`--background` … `--sidebar-*`, `--chart-*`) to `--wo-*` tokens per D1; keep `color-scheme: dark` and a single token set
- [x] 1.5 Extend `@theme inline`: colour utilities (`surface*`, `border-*`, `fg*`, `link*`, `status-*`, `banner-*`, `replay-*`), explicit radii (4/5/6/8/10 px), font families, text sizes (label, badge, ui, dialog-title, title, connect-title, kpi), `wo-pulse` keyframes and animations; body at 13 px / 1.45 in `@layer base`; global `prefers-reduced-motion` rule
- [x] 1.6 Add `src/test/no-hex.test.ts` guard scanning `src/**/*.{ts,tsx}` (excluding `src/api/schema.ts`) for hex colour literals
- [x] 1.7 Verify: `npm run dev` shows the placeholder page in Geist on the new background; `npm run build` emits font files and no Google Fonts URL in `dist/`; typecheck, lint, test pass

## 2. Status logic (increment 2)

- [x] 2.1 Create `src/test/fixtures.ts` with typed samples from `docs/EXPLORE_RESULT.md` §12 (deliveries in several statuses, a destination active/disabled, event summaries `failed`+recovered, `in_progress`, headers and query params with `[REDACTED]`)
- [x] 2.2 Create `src/lib/status.ts`: `StatusKind`, `StatusTone`, `StatusMeta`, per-kind exhaustive maps typed from `components["schemas"]` (no hand-written enum unions), UI-only `paused`, runtime value lists with compile-time coverage checks, `getStatusMeta` with unknown fallback, `statusToneVar`
- [x] 2.3 Add derivations to `src/lib/status.ts`: `isPaused`, `deliveryDisplayStatus`, `hasCountdown`, `isRecovered`, `isTerminal`, `canCancel` (unknown → `false`)
- [x] 2.4 Write `src/lib/status.test.ts`: every row of the `status-system` spec table, unknown fallback per kind, `isPaused` truth table (6 statuses × active/disabled/undefined), recovered/terminal/cancel/countdown cases; verify `npm run test` and `typecheck` pass

## 3. Formatters and live time (increment 3)

- [x] 3.1 Create `src/lib/format.ts`: `EMPTY_VALUE`, `formatBytes`, `formatDuration`, `formatRelative`, `formatUtc`, `formatCountdown`, `shortId`, `httpStatusClass` per the `value-formatting` spec, with injectable `now`, never throwing
- [x] 3.2 Write `src/lib/format.test.ts` covering every spec scenario, unit boundaries and invalid inputs; run with a fixed `now` and assert UTC output is time-zone independent
- [x] 3.3 Create `src/hooks/use-now.ts` (`useSyncExternalStore`, one shared interval per period, cleared on last unsubscribe) and `src/hooks/use-now.test.ts` with fake timers (shared interval, cleanup)

## 4. shadcn primitives and inline atoms (increment 4)

- [x] 4.1 `npx shadcn@latest add badge tooltip skeleton toggle-group`; review the diff: no colour variables re-added to `globals.css`, no unapproved dependency; if `Tooltip` doesn't include its own provider, add `TooltipProvider` in `src/App.tsx` and `src/test/render.tsx`
- [x] 4.2 `StatusBadge` (shadcn `Badge` + `cva` tone variants, strong and pulse handling, `aria-hidden` icon) + test (known, paused, unknown, pulse class)
- [x] 4.3 Internal `CopyButton` (clipboard, check icon ~1.5 s, `aria-label`, polite "Copied") and `IdChip` (short id, full-id tooltip, copy) + test (visible 8 chars, clipboard gets full id via `userEvent.setup()`)
- [x] 4.4 `Timestamp` (`<time dateTime>`, relative text via `useNow(15000)`, UTC tooltip on hover/focus, `—` for null) and `Countdown` (`useNow(1000)`, prefix, `role="timer"`, `due`) + tests with fake timers
- [x] 4.5 `HttpStatus`, `ErrorCodeChip`, `RedactedValue` + `isRedacted`, `ReplayTag` + tests (status class tones, unknown code, redacted styling)
- [x] 4.6 `DeliveryRatio` and `RecoveredMarker` (take `DeliverySummary`, use `isRecovered`) + tests with the §12 fixtures
- [x] 4.7 Verify typecheck, lint, test pass

## 5. Tables, layout and state atoms (increment 5)

- [x] 5.1 `KeyValueTable` (string and string[] values, link-coloured keys, wrapping values, `RedactedValue`, empty label) + test with the §12 headers/query fixture
- [x] 5.2 `SectionCard` and `MetaGrid` (1 px gap grid, uppercase labels, `columns` prop)
- [x] 5.3 `SegmentedControl` on shadcn `ToggleGroup` (single, accessible name, no empty value) + test (arrow keys, change, re-click doesn't clear)
- [x] 5.4 `Banner` (danger/warning/paused/info via `cva` and banner tokens, roles) + role test
- [x] 5.5 `EmptyState`, `ErrorState` (detail, copyable request id, Retry), `NotFoundState` (retention copy) + tests (retry handler, request id copy, retention text)
- [x] 5.6 Skeleton helpers `SkeletonLines`, `SkeletonTable`, `SkeletonCard` on shadcn `Skeleton` (decorative, single "Loading" label)
- [x] 5.7 Verify typecheck, lint, test pass

## 6. Dev-only Foundations page (increment 6, optional)

- [x] 6.1 `src/features/foundations/FoundationsPage.tsx`: token swatches (via `var(--wo-…)`, names from a list, no hex), all badges per kind from the runtime value lists, inline atoms, banners, a `SegmentedControl` and skeleton samples
- [x] 6.2 Register `/_foundations` in `src/routes/router.tsx` only when `import.meta.env.DEV`, lazily imported
- [x] 6.3 Smoke test rendering `FoundationsPage` with `renderWithProviders` (every delivery label present)
- [x] 6.4 Verify: page visible under `npm run dev`; after `npm run build` no `dist/` file contains the Foundations page code

## 7. Final checks

- [x] 7.1 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test` and `npm run build` pass
- [x] 7.2 Manual pass on `/_foundations` and the placeholder page: keyboard focus visible on copy buttons, tooltips and segmented control; reduced-motion stops pulses
- [x] 7.3 `git status`: only expected files changed (`package.json`, lockfile, `src/styles`, `src/main.tsx`, `src/lib`, `src/hooks`, `src/components/{ui,common}`, `src/features/foundations`, `src/routes/router.tsx`, `src/test`, possibly `src/App.tsx`); nothing committed
