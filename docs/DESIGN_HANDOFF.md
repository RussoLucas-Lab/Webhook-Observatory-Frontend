# Design handoff — notes for implementation

Distilled from the Claude Design bundle (`docs/design/project/Webhook Observatory.dc.html`)
and checked against `docs/EXPLORE_RESULT.md` and `docs/CLAUDE_DESIGN_PROMPT.md`.

The prototype is a single file with inline styles and a mock state machine. Use it for **layout, hierarchy,
spacing and colour**. Rebuild everything with shadcn primitives and tokens; don't port its markup.

---

## 1. Foundations

### Typography

| Use | Font | Size / weight |
|---|---|---|
| Base UI text | Geist | 13 px / 1.45, weight 400 |
| Page title | Geist | 16 px / 600 |
| Dialog title | Geist | 15 px / 600 |
| Connect title | Geist | 20 px / 600, letter-spacing -.02em |
| Section labels, table headers | Geist | 11 px, uppercase, letter-spacing .06–.08em, muted |
| Badges | Geist | 11.5 px / 500 |
| Technical values (IDs, URLs, headers, JSON, codes, durations) | Geist Mono | 12–12.5 px |
| KPI values | Geist Mono | 22 px / 600, letter-spacing -.02em |

The prototype loads Geist from Google Fonts. How we load it is an open decision (see section 6).

### Colour tokens

Named as in the prototype's Foundations page. Map them to shadcn CSS variables in `src/styles`.

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0b0c0e` | App background |
| `--surface` | `#0e0f12` | Sidebar, top bar, cards, tables |
| `--surface-raised` | `#111316` | Table headers, card headers, dialogs |
| `--surface-hover` | `#14171b` | Row hover |
| — (selected) | `#171a1e` / `#1a1d22` | Nav hover / selected item, segmented control "on", chips |
| `--border` | `#1d2025` | Card and table borders |
| — (row divider) | `#15181c` | Lines between rows |
| — (control border) | `#23272d` | Outline buttons and toggles (their text identifies them) |
| — (field border) | `#5f656e` | Text fields, selects, checkboxes and radios. Added in `ui-polish`: the prototype's `#23272d` is 1.24–1.30:1 on the surfaces, and WCAG asks for 3:1 (this is 3.17–3.33:1) |
| `--border-strong` | `#2a2e35` | Inputs, chips, dialog borders |
| `--text` | `#e6e8eb` | Primary text |
| — (secondary text) | `#c3c8d0` | Values in tables |
| `--text-muted` | `#8b929c` | Labels, secondary info |
| — (faint text) | `#7c828b` | Help text, `[REDACTED]`, captions, line numbers. The prototype's `#6b7078` is 3.61–3.93:1 and AA asks for 4.5:1 (this is 4.64–5.05:1) |
| — (fainter) | `#4a4f57` | Decorative separators only |
| `--accent` | `#6e8bff` | Primary buttons, active tab underline, focus, live row highlight |
| — (link) | `#8da2ff` / hover `#b4c1ff` | Links, event-id links, JSON keys, header names |

Unnamed shades in the prototype (marked —) should become named tokens too (e.g. `--surface-selected`,
`--border-subtle`, `--border-control`, `--text-secondary`, `--text-faint`). No hex in components.

### Status tokens

| Token | Hex | Statuses |
|---|---|---|
| `--status-succeeded` | `#3fb97f` | `succeeded`, `success`, `active`, 2xx |
| `--status-dead` | `#f0525e` | `dead_letter`, `failed`, `permanent_error`, `revoked`, 5xx |
| `--status-retry` | `#e5a43b` | `retry_scheduled`, `retryable_error`, 4xx |
| `--status-processing` | `#4aa3ff` | `processing`, `in_progress` (pulsing glyph) |
| `--status-pending` | `#8b929c` | `pending`, `disabled` |
| `--status-paused` | `#a78bfa` | derived **paused**, `abandoned` |
| — (neutral) | `#868c95` | `cancelled`, `no_deliveries`. The prototype's `#6b7078` is 3.25–3.51:1 on its badge tint; this is 4.61–4.99:1 |

Other semantic colours used for banners:

| Banner | Background / border / text |
|---|---|
| Danger (401, revoked) | `#2a1014` / `#6b1f28` / `#ff8a93` |
| Warning (network, one-time token, retry countdown) | `#2a1f0c` / `#5a4214` / `#f1c36b` |
| Paused / disable destination | `#1a1530` / `#3d3270` / `#c4b5fd` |
| Replay tag | border `#3a3f9a`, text `#a9b3ff` |

### Radii and spacing

- Radii: 4 px (chips, small tags), 5 px (badges, nav items), 6 px (inputs, buttons, banners), 8 px (cards, tables), 10 px (dialogs), 999 px (filter chips).
- Page padding 16 × 20 px. Card padding 12 × 14 px. Table header 7 × 14 px, rows 8–9 × 14 px. Gap 12 px between columns.
- Sidebar 196 px wide. Top bar 44 px high. Delivery sheet 520 px wide. Min app width 1100 px.

### Motion

- `wo-pulse` (opacity 1 → .35, 1.2 s): `processing` / `in_progress` glyph and the Live dot (1.6 s).
- `wo-slide` (translateX 24 px → 0, 180 ms ease-out): side sheet entry.
- New rows in Live mode: accent tint `#6e8bff12` + inset 2 px accent left border, fading out.
- Respect `prefers-reduced-motion`.

---

## 2. Status system (`StatusBadge`)

Badge = glyph + label, coloured text on a tinted background (`color` at ~11 % alpha) with a border (~27 % alpha).
`dead_letter` is stronger (~20 % background, ~53 % border). Unknown values fall back to muted grey with the raw value as label.

| Kind | Value | Label | Prototype glyph | Token |
|---|---|---|---|---|
| delivery | `pending` | Pending | ○ | pending |
| delivery | `processing` | Processing | ● (pulse) | processing |
| delivery | `retry_scheduled` | Retry scheduled | ↻ | retry |
| delivery | `succeeded` | Succeeded | ✓ | succeeded |
| delivery | `dead_letter` | Dead letter | ✕ (strong) | dead |
| delivery | `cancelled` | Cancelled | ⊘ | neutral |
| derived | `paused` | Paused — destination disabled | ❙❙ | paused |
| event rollup | `in_progress` | In progress | ● (pulse) | processing |
| event rollup | `failed` | Failed | ✕ | dead |
| event rollup | `succeeded` | Succeeded | ✓ | succeeded |
| event rollup | `cancelled` | Cancelled | ⊘ | neutral |
| event rollup | `no_deliveries` | No deliveries | – | neutral |
| attempt | `in_progress` | In progress | ● (pulse) | processing |
| attempt | `success` | Success | ✓ | succeeded |
| attempt | `retryable_error` | Retryable error | ↻ | retry |
| attempt | `permanent_error` | Permanent error | ✕ | dead |
| attempt | `abandoned` | Abandoned | ⌀ | paused |
| endpoint / destination | `active` | Active | ● | succeeded |
| endpoint / destination | `disabled` | Disabled | ○ | pending |
| endpoint | `revoked` | Revoked | ⊘ | dead |

Replace the Unicode glyphs with lucide icons of similar meaning (e.g. `Circle`, `CircleDot`, `RotateCw`,
`Check`, `X`, `Ban`, `Pause`, `Minus`). Keep them small (≈ 10–12 px).

Inline atoms (all mono):

- HTTP status: 2xx green, 4xx amber, 5xx red, none `—` muted.
- `error_code` chip: `#1a1d22` background, `#2a2e35` border, 4 px radius.
- `[REDACTED]`: faint and italic.
- `replay` tag: 10 px uppercase mono, indigo outline.
- Event "recovered" marker: `✓ replayed OK` in green, 11 px, next to a `failed` badge.
- ID chip: first 8 chars + copy icon; full id in a tooltip.

---

## 3. Screens in the prototype

| Screen | Status in design | Notes |
|---|---|---|
| Foundations | Done | Tokens, all badges, inline atoms |
| App shell | Done | Sidebar: logo, nav (Events, Deliveries, Dashboard, Projects), Foundations link at the bottom. Top bar: breadcrumbs, health dot, Live toggle with "Ns ago", disconnect button |
| Events list | Done | Filter chips + "Clear all", 7-column grid, Live highlight on new row, Load more |
| Event detail | Done | Header (id, copy, rollup badge, Replay), meta grid, Body / Headers / Query tabs with Raw / Copy / Download, Deliveries panel (oldest first, replay tags) |
| Replay dialog | Done | Radio list of destinations, "linked" note, disabled ones greyed out |
| Delivery sheet | Done | Header, meta, retry banner with countdown + Cancel, numbered attempt timeline with response excerpt, footer with backoff + Replay event |
| Deliveries list | Done | Status tabs with counts, Destination and event-id filters, row actions Cancel / Replay |
| Dashboard | Done | 1h/24h/7d, Hour/Day, endpoint/destination select, 6 KPIs, stacked bar chart with partial buckets dimmed, "Needs attention" |
| Connect | Done | URL, key with Show, health, 401 and network error variants, Remember checkbox |
| Projects list | Done | Name, description, created; New project dialog |
| Project detail | Done | Inline edit, Endpoints / Destinations / Events tabs, "+ New endpoint" / "+ New destination" |
| Endpoint detail | Done | Enable switch, Revoke (type-to-confirm dialog), masked ingest URL, Signature and Dedup cards, linked destination chips, recent events |
| One-time URL dialog | Done | Warning, URL + Copy, curl example, "I've copied it" |
| Destination detail | Done | Form with inline DNS error, "Checking DNS…" pending save, disable warning, help text, deliveries list |

**Not designed** (we'll build them from the brief using the same tokens and patterns):

- Create endpoint form (name, signature secret, signature header, dedup header).
- Create destination form (the detail form, empty) and the auth-header set / replace / remove flow.
- Signature secret set / replace / remove dialogs; "Link destination" combobox.
- Loading skeletons, empty states, error states, and the retention 404 state for every view.
- First-run onboarding (create project → endpoint → destination → link).
- Global "API unreachable" banner and error toasts with copyable Request ID.
- Delivery detail as a full page (`/deliveries/:id`), status tabs on the destination's deliveries.

---

## 4. Design vs API: mismatches to resolve

| # | Design shows | API reality | Proposal |
|---|---|---|---|
| M1 | Top bar "API ok · v0.4.2" | `/health` returns only `{"status":"ok"}`; no version | Show "API ok" only, or read `info.version` from `/openapi.json` once |
| M2 | Deliveries nav badge `21` and status tab counts (2, 1, 4, 21) | `GET /deliveries` has no counts (G11) | Use `stats/overview` `by_status` for a time window (e.g. 7d = retention) and label it as such, or drop the counts except dead letter |
| M3 | Footer "backoff 5s → 10s → 20s → 40s" | Retry settings aren't exposed (G13); base delay is configurable | Compute from the documented default formula `min(900, 5·2^(n−1))` and label it "default schedule", or show only the next-retry countdown |
| M4 | Mock IDs like `evt_8f3a2c1d`, `dlv_c04e91a7` | IDs are bare UUIDs | Show the first 8 UUID chars, no prefix |
| M5 | Event list has no project column; filter chip "project: shop-prod" | `GET /events?project_id` exists | OK, no change |
| M6 | Destination deliveries panel has no status tabs | Brief asks for status tabs | Follow the brief |
| M7 | Download button on body | `Content-Disposition` isn't readable by JS (G20) | Build the filename client-side: `<event_id>.bin` (or by content type) |
| M8 | Sidebar order: Events, Deliveries, Dashboard, Projects | Brief: Dashboard, Events, Deliveries, Projects | Decide (see section 6) |
| M9 | Network error banner on Connect only | An unhandled 500 has no CORS headers, so it also looks like a network error (G19) | Banner copy should say "unreachable, CORS, or server error" |
| M10 | "Foundations" link in the sidebar | Design-system page, not a product screen | Keep only in dev builds (or drop) |

None of these require faking data, but M1–M3 need a decision before the related screens are built.

---

## 5. Component inventory

Reusable components the design implies (target: `src/components/common`):

`StatusBadge`, `IdChip`, `Timestamp` (relative + UTC tooltip), `Countdown`, `HttpStatus`, `ErrorCodeChip`,
`RedactedValue`, `ReplayTag`, `RecoveredMarker`, `DeliveryRatio` ("2/3" or segmented bar), `KeyValueTable`,
`JsonViewer`, `BodyViewer` (JSON / raw / binary / empty), `FilterBar` + `FilterChip`, `LoadMore`,
`EmptyState`, `ErrorState`, `NotFoundState` (retention), `MetaGrid` (the 1px-gap key/value grid in event detail
and the KPI row), `SectionCard` (bordered card with a raised header), `DataTable` (dense grid table with
hover rows), `SegmentedControl` (time window, bucket), `AttemptTimeline`, `ConfirmDialog` (incl. type-to-confirm),
`OneTimeSecretDialog`, `Banner` (danger / warning / paused / info).

---

## 6. Decisions

**Resolved 2026-12-10: all recommendations below were accepted.**

- Sidebar order: Events, Deliveries, Dashboard, Projects; landing route `/events`.
- Deliveries tabs: only a dead-letter count, from `stats/overview` over the last 7 days, labelled "7d".
- Delivery footer: countdown and "attempt n of max" only; no computed backoff schedule.
- Fonts: self-hosted via `@fontsource/geist-sans` and `@fontsource/geist-mono`.
- Key storage: `localStorage` when "Remember on this device" is checked, `sessionStorage` otherwise; Disconnect clears both.
- Dependencies approved: `sonner`, `react-hook-form`, `zod` (+ `@hookform/resolvers`), `@fontsource/geist-sans`, `@fontsource/geist-mono`. JSON viewer is in-house (no highlighter library). List virtualisation is decided when the body viewer is built (P4).

Original options and recommendations, for reference:

1. **Sidebar order** (M8): design puts Events first; brief puts Dashboard first. Recommendation: Events first (debugging is the main job), landing route `/events`.
2. **Counts on the Deliveries tabs** (M2): window-based counts from stats, or none. Recommendation: only a dead-letter count from `stats/overview` over 7 days, labelled "7d".
3. **Backoff text** (M3): computed default schedule vs countdown only. Recommendation: countdown only, plus "attempt n of max".
4. **Font loading**: Google Fonts link vs a self-hosted package (`@fontsource/geist-sans`, `@fontsource/geist-mono`, a new dependency). Recommendation: self-hosted; this is a self-hosted tool that may run offline.
5. **Key storage** for "Remember on this device": `localStorage` when checked, `sessionStorage` otherwise. Recommendation: exactly that, plus a visible "Disconnect" that clears both.
6. **Dependencies not in the approved stack** that the design pushes towards: a form library (`react-hook-form` + `zod`, which shadcn's Form uses), a toast library (`sonner`, which the shadcn CLI installs), list virtualisation for 1 MiB bodies (`@tanstack/react-virtual`), and JSON syntax highlighting. Recommendation: accept `sonner`, `react-hook-form` + `zod`; write a small in-house JSON tree with collapsing instead of a highlighter library; decide virtualisation when we build the body viewer.
