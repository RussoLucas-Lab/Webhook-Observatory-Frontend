## Context

P0 (`bootstrap-frontend`, archived) left a building app: Vite + React 19 + TS strict, Tailwind v4 via
`@tailwindcss/vite`, shadcn (`radix-vega` style, `radix-ui` package, `class-variance-authority`, `clsx` +
`tailwind-merge`), one shadcn primitive (`src/components/ui/button.tsx`), and a dark-only `:root` token set in
`src/styles/globals.css` that is still shadcn's neutral palette with system fonts. There are no Inter remnants
(`@fontsource-variable/inter` was removed in P0; checked `package.json`, `src/`, `index.html`). `src/lib/` holds only
`utils.ts` (`cn`). `src/api/schema.ts` exports every status enum we need: `DeliveryStatus`, `AttemptOutcome`,
`EndpointStatus`, `DestinationStatus`, `OverallDeliveryStatus`, plus `DeliverySummary`, `DeliveryRead`,
`DestinationRead`.

Inputs: `docs/DESIGN_HANDOFF.md` §1–2 (tokens, status table, inline atoms) and §5 (component inventory);
`docs/CLAUDE_DESIGN_PROMPT.md` §3, §5, §8; `docs/EXPLORE_RESULT.md` §6–7 (enums, lifecycles) and §12 (fixtures);
the prototype `docs/design/project/Webhook Observatory.dc.html` (Foundations page, `ST` status table). Source
priority per `CLAUDE.md`: API/`openapi.json` for shapes, design for visuals, brief for behaviour.

## Goals / Non-Goals

**Goals:**
- One token layer that both shadcn primitives and our components read; no hex outside `src/styles`.
- One status map and the domain derivations, typed against the generated schema so a new enum value breaks
  `typecheck` instead of rendering wrong.
- Pure, deterministic formatters (injectable `now`) that every screen reuses.
- Presentational atoms with no data fetching, ready for P2–P10.
- Small, independently verifiable increments.

**Non-Goals:**
- API client, `ApiError`, toasts, Connect, app shell, polling, name resolution (P2).
- `JsonViewer`, `BodyViewer` (P4), `AttemptTimeline` (P5), `FilterBar`/`FilterChip`, `LoadMore`, `DataTable` (P3),
  `ConfirmDialog`, `OneTimeSecretDialog` (P9) — they need behaviour or data that belongs to those phases.
- shadcn primitives no P1 atom uses (Tabs, Dialog, Sheet, Input, Select): added by the phase that first uses them, so
  we don't ship untested, unused files. Tokens are mapped so they look right when added.
- Storybook, visual regression tests, light theme.

## Decisions

### D1. Two-layer tokens: `--wo-*` raw tokens, shadcn variables alias them

The handoff names (`--bg`, `--surface`, `--border`, `--accent`, `--text`) collide with shadcn's variables of
different meaning: shadcn `--accent` is a hover surface, the handoff's is the blue brand accent.

- **Chosen:** layer 1 in `:root` = project tokens prefixed `--wo-` holding the only hex values in the repo
  (`--wo-bg`, `--wo-surface`, `--wo-surface-raised`, `--wo-surface-hover`, `--wo-surface-nav` (#171a1e),
  `--wo-surface-selected` (#1a1d22), `--wo-border`, `--wo-border-subtle` (row divider), `--wo-border-control`,
  `--wo-border-strong`, `--wo-text`, `--wo-text-secondary`, `--wo-text-muted`, `--wo-text-faint`,
  `--wo-text-fainter`, `--wo-accent`, `--wo-link`, `--wo-link-hover`, `--wo-status-{succeeded,dead,retry,processing,
  pending,paused,neutral}`, `--wo-banner-{danger,warning,paused,info}-{bg,border,fg}`, `--wo-replay-{border,fg}`).
  Layer 2 = shadcn variables as aliases: `--background: var(--wo-bg)`, `--card`/`--sidebar: var(--wo-surface)`,
  `--popover: var(--wo-surface-raised)`, `--primary: var(--wo-accent)`, `--accent: var(--wo-surface-selected)`,
  `--muted: var(--wo-surface-raised)`, `--muted-foreground: var(--wo-text-muted)`, `--border: var(--wo-border)`,
  `--input: var(--wo-border-control)`, `--ring: var(--wo-accent)`, `--destructive: var(--wo-status-dead)`,
  `--chart-1..5` → status tokens (P7 may refine).
- `@theme inline` exposes our tokens as Tailwind colours: `surface`, `surface-raised`, `surface-hover`,
  `surface-nav`, `surface-selected`, `border-subtle`, `border-control`, `border-strong`, text levels as `fg`,
  `fg-secondary`, `fg-muted`, `fg-faint`, `fg-fainter` (so classes read `text-fg-muted`, not `text-text-muted`),
  `link`, `link-hover`, `status-*`, `banner-*`, `replay-*`. Components write `bg-surface-raised`, `text-status-dead`,
  `bg-status-dead/10`. Tailwind v4 opacity modifiers on CSS-variable colours compile to `color-mix`, so badge tints
  (≈11 % bg / 27 % border; dead letter 20 % / 53 %) need no extra tokens.
- Alternatives: rename handoff tokens into shadcn names only (loses the status/banner sets and the unnamed shades);
  keep the handoff names unprefixed (breaks shadcn primitives).

Radii are set explicitly in `@theme` (not derived from `--radius`): `xs` 4 px (chips, tags), `sm` 5 px (badges,
nav), `md` 6 px (inputs, buttons, banners), `lg` 8 px (cards, tables), `xl` 10 px (dialogs), `full` for filter
chips. Typography tokens: `--text-label` 11 px, `--text-badge` 11.5 px, `--text-ui` 13 px (body base, line-height
1.45), `--text-dialog-title` 15 px, `--text-title` 16 px, `--text-connect-title` 20 px, `--text-kpi` 22 px. Motion:
`--animate-wo-pulse` (1.2 s) and `--animate-wo-pulse-slow` (1.6 s) with `@keyframes` in `@theme`; components use
`motion-safe:` so `prefers-reduced-motion` disables them; a global reduced-motion rule also shortens transitions.
`wo-slide` is deferred to P5 (sheet).

### D2. Fonts: `@fontsource/geist-sans` + `@fontsource/geist-mono`, static weights

Import `400`, `500`, `600` for Geist and `400`, `500` for Geist Mono in `src/main.tsx` (matches the prototype's
Google Fonts request). `--font-sans` / `--font-mono` in `@theme` list the fontsource family names first, then the
system stacks. The exact `font-family` names are read from the installed CSS (expected `"Geist Sans"` /
`"Geist Mono"`) rather than assumed. Alternative: variable-font packages (`@fontsource-variable/*`) — not in the
approved list.

### D3. Status map: one table keyed by kind, typed by the schema

`src/lib/status.ts`:

```ts
type StatusKind = "delivery" | "attempt" | "endpoint" | "destination" | "event";
type StatusTone = "succeeded" | "dead" | "retry" | "processing" | "pending" | "paused" | "neutral";
interface StatusMeta { tone: StatusTone; icon: LucideIcon; label: string; pulse?: boolean; strong?: boolean; unknown?: boolean }
```

- Per kind a `Record<Enum, StatusMeta>` with `satisfies`, enums imported from `components["schemas"]` (no
  hand-written unions). Delivery has one extra UI-only key `paused` (`DeliveryDisplayStatus = DeliveryStatus |
  "paused"`). Endpoint and destination share `active`/`disabled` entries; endpoint adds `revoked`.
- Runtime value lists (`DELIVERY_STATUSES`, …) exist for tests and the Foundations page, with a compile-time check
  that each list covers its union exactly.
- `getStatusMeta(kind, value: string): StatusMeta` — unknown values return `{ tone: "pending", icon: CircleHelp,
  label: <raw value>, unknown: true }` (handoff: muted grey with the raw value).
- Icons (lucide, per handoff §2): pending `Circle`, processing/in_progress `CircleDot` + pulse, retry
  `RotateCw`, succeeded/success `Check`, dead_letter/failed/permanent_error `X` (dead_letter `strong`),
  cancelled `Ban`, paused `Pause`, no_deliveries `Minus`, abandoned `CircleSlash`, active `CircleDot` (no pulse),
  disabled `Circle`, revoked `Ban`. Icons are an implementation detail; tone, label and flags are fixed in the
  `status-system` spec table.
- `statusToneVar(tone)` returns `var(--wo-status-…)` for non-Tailwind consumers (Recharts in P7).
- Derivations, all pure:
  - `isPaused(delivery: Pick<DeliveryRead,"status">, destination?: Pick<DestinationRead,"status">)` — status is
    `pending`/`retry_scheduled` **and** destination is `disabled`. Destination not yet resolved → `false`.
  - `deliveryDisplayStatus(delivery, destination?)` → `"paused"` or the raw status (what `StatusBadge` gets).
  - `hasCountdown(delivery, destination?)` — `retry_scheduled`, or `pending` when not paused.
  - `isRecovered(summary: DeliverySummary)` — `overall_status === "failed" && by_status.succeeded > 0`.
  - `isTerminal(status)` — `succeeded | dead_letter | cancelled`; `canCancel(status)` — `pending | retry_scheduled`
    (paused deliveries are still cancellable). Both accept `string`; unknown values → `false` (no Cancel button
    offered; P5 decides polling for unknowns).

### D4. Formatters: pure functions, `now` injected, never throw

`src/lib/format.ts` (inputs mirror API types: ISO strings with `Z`, numbers, `null`):

| Function | Output examples |
|---|---|
| `formatBytes(n)` | `0 B`, `112 B`, `2.4 KB`, `1.0 MB` (1024 base, one decimal from KB) |
| `formatDuration(ms)` | `842 ms`, `1.2 s`, `2m 05s`, `1h 02m` |
| `formatRelative(iso, now?)` | `just now` (< 5 s), `42s ago`, `2m ago`, `3h ago`, `5d ago`, future `in 18s` |
| `formatUtc(iso)` | `2026-12-10 14:05:11 UTC` |
| `formatCountdown(targetIso, now?)` | `18s`, `1m 05s`, `14m 59s`, `due` when ≤ 0 |
| `shortId(id)` | first 8 characters |
| `httpStatusClass(code)` | `"1xx" \| "2xx" \| "3xx" \| "4xx" \| "5xx" \| "none"` (`null` → `none`) |

`null`, `NaN`, negative sizes and unparsable dates return the `"—"` placeholder (exported `EMPTY_VALUE`). Hand-rolled
rather than `Intl.RelativeTimeFormat`, whose output ("2 minutes ago") doesn't match the design's compact form.

### D5. Live time: one shared ticker per interval

`src/hooks/use-now.ts`: `useNow(intervalMs)` built on `useSyncExternalStore` with one module-level `setInterval`
per distinct interval, started on first subscriber and cleared on last. `Countdown` uses 1 s, `Timestamp` 15 s. A
list of 200 rows therefore runs two timers, not 200. Alternative: an interval per component (simpler, but scales
badly with Live lists).

### D6. Component conventions

- Location `src/components/common/<PascalName>.tsx`, named exports, co-located `<PascalName>.test.tsx`; no barrel
  file. Props are primitives or generated schema types; no hooks that fetch; every component accepts `className`
  merged with `cn`. Variants via `cva`.
- Monospace (`font-mono`) for ids, HTTP codes, error codes, durations, header keys/values.
- Built on shadcn primitives added via `npx shadcn@latest add`: `badge` (StatusBadge base), `tooltip` (IdChip,
  Timestamp, Countdown), `skeleton`, `toggle-group` (SegmentedControl: single-select, arrow keys, prevents
  deselect-to-empty). If the generated `tooltip.tsx` doesn't wrap its own `TooltipProvider`, add one in `App.tsx`
  and in `src/test/render.tsx`.
- A small internal `CopyButton` (clipboard write, icon swaps to `Check` for ~1.5 s, `aria-label`, polite live
  region "Copied") is shared by `IdChip` and `ErrorState`. No toast (sonner arrives in P2).
- Smart-vs-dumb: atoms that encode a domain rule take the schema object and apply the rule from `status.ts`
  (`RecoveredMarker` and `DeliveryRatio` take a `DeliverySummary`; `RecoveredMarker` renders nothing unless
  `isRecovered`). `StatusBadge` takes `kind` + `value: string`; callers pass `deliveryDisplayStatus(...)` for paused.
- Accessibility: badges expose the label as text (icon `aria-hidden`); `Timestamp` renders `<time dateTime>` and
  its tooltip is reachable by keyboard focus; `Countdown` uses `role="timer"` without `aria-live` (no announcement
  every second); `Banner` uses `role="alert"` for danger, `role="status"` otherwise.

Component API summary (details in the `ui-atoms` spec): `StatusBadge {kind, value}`, `IdChip {id, copyable?}`,
`Timestamp {value}`, `Countdown {target, prefix?}`, `HttpStatus {code}`, `ErrorCodeChip {code}`, `RedactedValue
{value}` + `isRedacted()`, `ReplayTag`, `RecoveredMarker {summary}`, `DeliveryRatio {summary}`, `KeyValueTable
{entries: Record<string, string | string[]>, emptyLabel?}`, `EmptyState {icon?, title, description?, action?}`,
`ErrorState {title?, detail?, requestId?, onRetry?}`, `NotFoundState {resource, id?, action?}`, `Banner {variant,
title?, children, action?}`, `SectionCard {title, actions?, children}`, `MetaGrid {items: {label, value}[],
columns?}`, `SegmentedControl {value, onValueChange, options, aria-label}`, skeletons `SkeletonLines`,
`SkeletonTable`, `SkeletonCard`.

### D7. Dev-only Foundations page

`src/features/foundations/FoundationsPage.tsx` renders token swatches (from a token-name list, colours via
`var(--wo-…)`), every status badge (from the runtime value lists), and the inline atoms. Registered in
`router.tsx` only when `import.meta.env.DEV`, with a lazy import so the chunk is not in `dist/`. Mirrors the
devtools pattern accepted in P0 (handoff M10).

### D8. Test strategy

- `status.test.ts`: table-driven over every runtime value list → expected tone, label, icon presence, pulse/strong;
  unknown fallback; `isPaused` truth table (6 statuses × destination active/disabled/undefined); `isRecovered`,
  `isTerminal`, `canCancel`, `hasCountdown`, `deliveryDisplayStatus`.
- `format.test.ts`: fixed `now`, unit boundaries (1023/1024 B, 999/1000 ms, 59/60 s, 59/60 min), past/future, `null`
  and invalid inputs.
- `use-now.test.ts`: fake timers, one interval shared, cleared on unmount.
- Component tests (Testing Library, `renderWithProviders`): StatusBadge (label, unknown raw label, pulse), IdChip
  (8 chars, copy writes the full id via `userEvent.setup()` clipboard stub), Timestamp (relative text, `dateTime`,
  UTC tooltip on focus), Countdown (fake timers, "due"), HttpStatus (tone per class), KeyValueTable (`[REDACTED]`
  marker, multi-value rows), RecoveredMarker/DeliveryRatio with §12 fixtures, SegmentedControl (keyboard + change),
  Banner roles, NotFoundState copy.
- Fixtures in `src/test/fixtures.ts` copied from `docs/EXPLORE_RESULT.md` §12, typed with schema types.
- Guard test `src/test/no-hex.test.ts`: scans `src/**/*.{ts,tsx}` (excluding `src/api/schema.ts`) for hex colour
  literals; fails with the file name. Enforces "no hard-coded hex" without a custom ESLint rule.
- No snapshot or visual tests.

## Risks / Trade-offs

- [Re-mapping shadcn variables changes `Button` and future primitives' look] → Foundations page shows them; P0's
  placeholder test asserts text only.
- [Tailwind `color-mix` tints differ slightly from the prototype's hex+alpha] → acceptable; same alpha values.
- [Fontsource family names or weights differ from expectation] → task reads the installed CSS before wiring.
- [shadcn CLI `add` may modify `globals.css` or add deps] → run with review of the diff; revert any variable it
  re-adds; any new npm dependency outside the approved list stops the task and is reported.
- [Shared ticker and fake timers interact badly in tests] → tests reset the module ticker between cases.
- [Unknown status rendered as grey like `pending`] → distinguished by the `CircleHelp` icon and raw label.

## Migration Plan

Additive. `globals.css` is rewritten in place; rollback = revert the commit. No data or API impact.

## Open Questions

> **Resolved 2026-12-11:** Lucas accepted every proposed answer below as written. They are now decisions.

1. **Info banner colours** — handoff defines danger, warning, paused only. Proposal: derive info from accent
   (`--wo-accent` ≈ 10 % bg, 30 % border, `--wo-link` text) as separate `--wo-banner-info-*` tokens.
2. **HTTP 1xx/3xx colour** — handoff colours only 2xx/4xx/5xx. Proposal: 1xx/3xx in secondary text (neutral). Note
   the backend treats 3xx as a permanent error (redirects aren't followed), so dead-red is the alternative.
3. **Unknown statuses in `isTerminal`/`canCancel`** — proposal returns `false` for both (no Cancel offered; polling
   policy for unknowns decided in P5).
4. **Recovered rule wording** — `CLAUDE.md` says "when `by_status.succeeded > 0`", the brief says "`dead_letter > 0`
   and `succeeded > 0`". Equivalent because `failed` implies `dead_letter > 0`; implemented as `overall_status ===
   "failed" && succeeded > 0`.
5. **IdChip format** — the prototype Foundations page shows `evt_01HZ…8f3a2c1d` (prefix + tail); `CLAUDE.md` and
   M4 say first 8 UUID characters, no prefix. Following `CLAUDE.md`.
6. **`DeliveryRatio` meaning** — inferred from the prototype rows (`2/3` in progress, `1/3` failed, `0/0` no
   deliveries) as `by_status.succeeded / total`, replays included. Confirm; colour is neutral text (prototype gives
   none).
7. **Retention copy** — the retention period isn't exposed by the API (G13/G21); `NotFoundState` says "7 days by
   default".
8. **Two unnamed "selected" shades** (`#171a1e` nav hover, `#1a1d22` selected/chips) — kept as two tokens
   (`--wo-surface-nav`, `--wo-surface-selected`) rather than merged.
