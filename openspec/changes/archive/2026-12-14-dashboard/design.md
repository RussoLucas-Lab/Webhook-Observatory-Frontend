## Context

`/dashboard` renders a placeholder. What exists already:
- **P6:** `DeliverySheet` and `useDeliverySheet`, the dead-letter count from `stats/overview`, and the pattern for filters
  in the URL.
- **P2:** the Live context, the resource name index, and the `stats.overview` / `stats.timeseries` query keys.
- **P1:** `SegmentedControl`, `SectionCard`, the state components, `getStatusMeta` and `statusToneVar`.

Facts about the API, from `openapi.json` and the backend at `b21b7cd`:
- Both statistics endpoints take `from`, `to`, `endpoint_id` and `destination_id`; the series also takes `bucket`. `to`
  defaults to the server's now. The two ids are optional and combined with AND.
- An unknown id gives zeros, not 404.
- Events are anchored at `received_at`, deliveries at `created_at` with their current status, attempts at `started_at`.
- Buckets are aligned to UTC and zero-filled. A 24 h window that starts at 14:30 has **25** hourly buckets, not 24, and
  7 days has up to 169. The limit is 744.
- `success_rate`, `latency_ms.avg` and `latency_ms.p95` are nullable. Every other number is required.
- `GET /deliveries` filters by `event_id`, `destination_id` and `status` only: no endpoint and no dates.

## Goals / Non-Goals

**Goals:**
- The layout of the prototype's "Dashboard" screen, usable with the keyboard and without relying on colour.
- Stable cache keys over a moving window.
- Every derived number and the chart transform as pure, tested functions.

**Non-Goals:**
- See the proposal. Also: no change to what the Deliveries list shows or requests.

## Decisions

**D1. Module layout.** In `src/features/dashboard/`:
- `DashboardPage.tsx` (route), `DashboardControls.tsx`, `KpiRow.tsx`, `DeliveriesChartCard.tsx` (title, legend, states,
  chart/table switch), `DeliveriesChart.tsx` (the only file that imports Recharts), `BucketTable.tsx`,
  `AttentionPanel.tsx`
- pure: `filters.ts`, `kpis.ts`, `chart-data.ts`
- hooks: `use-dashboard-filters.ts`, `use-filter-target.ts`

Data hooks go in `src/api/hooks/use-stats.ts` and `use-latest-dead-letters.ts`.

**D2. URL state.** Keys are `window` (`1h`, `24h`, `7d`), `bucket` (`hour`, `day`), `endpoint_id` and `destination_id`.
Defaults (24h, hour) are left out. As in P3 and P6: invalid values are dropped with `replace`, unrelated parameters such
as `delivery` are kept, and a user's change pushes a history entry.

The filter is one value in the model, `{ kind: "endpoint" | "destination", id }`, so two filters at once can't be
represented. If a URL has both valid ids, `endpoint_id` wins and the other is removed.

**D3. One filter menu.** As in the prototype, one control reads "All endpoints / destinations". It opens a menu with a
radio group: "All", then Endpoints, then Destinations, each sorted by name with its project in muted text and a mark for
disabled or revoked ones. Picking an item replaces the previous one, which makes the exclusion visible. The trigger shows
the selection (`endpoint: shopify-orders`), so there is no chip.

**D4. Bucket guard.** A pure `maxBuckets(window, bucket)` gives the worst case, `ceil(window / bucket) + 1`. A
combination is offered only if that is at most 744. Every combination passes today (the largest is 7d by hour, 169), so
the guard only protects a future window. Besides it, Day is disabled for 1h, where it would draw one or two bars (Q1).
Choosing 1h while on Day switches to Hour.

**D5. A moving window with a stable key.** The query key holds the window's name, never a timestamp:
`stats.overview({ window, endpoint_id, destination_id })`, plus `bucket` for the series. The query function computes
`from` = now − window on each request and sends no `to`. So renders and ticks never create a cache entry, and every
refetch moves the window.
*Alternative:* `from` and `to` in the key, rounded to a minute. Rejected: a new entry, and a loading state, every minute.

The overview and the series are separate requests, so an event that arrives between them can make them differ by one
until the next poll. One combined query would avoid that but would tie their errors together.

**D6. Share the overview query with P6.** `use-stats.ts` exports `statsOverviewOptions(window, filter)`, and
`useDeadLetterCount` uses it. Its key (`{ window: "7d", destination_id }`) is already the one the Dashboard builds for 7d,
so both must run the same query function. Each observer keeps its own interval: 30 s there, 15 s here.

**D7. Polling.**
- Statistics: every 15 s while Live is on (Q2), never in the background, `staleTime` 15 s. They are aggregates over up to
  seven days, and CLAUDE.md gives no interval for them.
- Needs attention: the shared Live interval (4 s), because it is a list.
- With Live off, nothing is polled. Changing a control still requests the new data.
- The page reports the **older** of the two statistics updates to the Live context. Reporting the dead letters would make
  the top bar say "updated 2s ago" over numbers that are 14 s old.

**D8. Previous data.** The statistics use `keepPreviousData`. After a change of window, bucket or filter, the old numbers
stay, dimmed and with `aria-busy`, until the new ones arrive. Text that describes the data (the chart's title, its axis)
comes from the response, not from the controls, so it never describes the wrong data. A background poll does not dim
anything. If the new request fails, the block shows its error, not the old numbers.

**D9. KPIs.** `kpis.ts` maps a `StatsOverview` to the six tiles:

| Tile | Value | Second line |
|---|---|---|
| Events received | `events_received` | with a destination: "routed to it" |
| Success rate | `success_rate` as a percentage, or "—" | "of finished deliveries" |
| Dead letters | `by_status.dead_letter` | "in window" |
| Open deliveries | pending + processing + retry scheduled | "3 pend · 1 proc · 4 retry", full words for screen readers |
| Retries | `attempts.retries` | "of 287 attempts · 17.8%", or "no attempts" when the total is 0 |
| Latency | `avg`, or "—" | "p95 941 ms · n=284" |

- "Finished" means succeeded or dead letter. The API leaves cancelled deliveries out of the rate.
- Percentages have one decimal and never round to a false extreme: below 1 the maximum is 99.9%, above 0 the minimum is
  0.1%. "100%" next to a dead letter would be wrong.
- Colour means status, so only Dead letters is coloured, and only above zero (Q3).
- The tiles are a `<dl>` with 3 columns, or 6 when there is room. `MetaGrid` has no second line or KPI size, and its
  column count is fixed.
- The value style is Geist Mono 22 px / 600. Only 400 and 500 are loaded, so `main.tsx` adds `geist-mono/600.css`, from
  the package already installed. Without it the browser draws a fake bold.

**D10. Chart form and series.** Stacked bars with a line, on one y axis: both are counts. There are four stacked series,
as in the prototype: Succeeded, Retry scheduled, Dead letter and Other (pending, processing and cancelled) (Q4). `other`
is the total minus the three named ones, so a status added later is still counted. The tooltip and the table list all six.

Stack order, from the baseline: Succeeded, Other, Retry scheduled, Dead letter. The prototype puts Other on top, next to
Dead letter. Measured on the card's surface, those two are 5.1 apart (OKLab ΔE × 100) for protan vision, under the floor
of 6. In the chosen order the closest neighbours are 11.7 apart (Q5). A 2 px gap also separates the segments.

**D11. Chart rendering.**
- Colours come only from `statusToneVar` and other CSS variables. The line uses the primary text token.
- Animation is off: every poll would replay it, and it would ignore reduced motion.
- Partial buckets are found by comparing the response's `from` and `to` with the bucket's bounds, not by position: a
  window can end exactly on a bound. They are drawn at 45% opacity, as in the prototype. The axis, the tooltip and the
  table also say "partial".
- Labels are UTC, and the title says so ("Deliveries per hour · UTC"). Daily buckets are UTC days, so local labels would
  be wrong. A pure function picks the ticks: the first and last bucket, and between them every third hour, or the
  midnights when there are more than 48 hourly buckets, or every day.

**D12. Accessibility.**
- Recharts' accessibility layer makes the chart focusable, and the arrow keys move the tooltip (checked with 3.11.3). The
  chart gets an accessible name, and its tooltip is announced politely, not with the default "assertive".
- A **Chart / Table** switch in the card shows the same buckets as a table (Q6). It is not in the prototype. It is the
  text alternative, and it helps anyone who can't tell the colours apart. The choice is not kept in the URL.
- The legend shows each status's icon and label, and ordinary text tokens for the words.

**D13. Bundle.** Recharts measures 606 kB minified, 144 kB gzipped, for the parts used here: about as much as the
current entry chunk. The route is already lazy, so a static import inside it keeps Recharts out of every other screen.
*Alternative:* a second lazy boundary around the chart, so the KPIs appear first. Rejected for now: it needs its own
fallback for a chunk that fails to load, to save time on one visit to a self-hosted tool.

**D14. Needs attention.** `useLatestDeadLetters` requests `GET /deliveries?status=dead_letter&limit=5`. Its key is the new
`deliveries.latest(params)`, nested under `deliveries.lists()` so that a replay or cancel refreshes it. It can't share
`deliveries.list()`, which holds infinite-query data.
- **No filter or a destination filter:** five rows, newest first, with badge, destination, event, last error and created.
  "View all" goes to `/deliveries?status=dead_letter`, with the destination when set.
- **Endpoint filter:** the API can't do it, so nothing is requested. The panel says so and links to
  `/events?endpoint_id=<id>&delivery_status=failed`, which the API does support (Q7).
- **Badge:** the prototype's "9 dead letter" is the KPI's count for the window, while the list has no time limit. It reads
  "9 · 24h", in the style of P6's "21 · 7d", and is hidden at zero or while unknown.

Rows follow `DeliveriesPanel`: a stretched button opens the sheet, and the event link sits above it. Dead letters are
terminal, so a row leaves only when newer ones push it out or retention deletes it. If it is gone when the sheet closes,
"View all" gets the focus.

**D15. Unknown filter id.** Since the statistics answer zeros, a wrong id would look like a quiet system.
`useFilterTarget` takes the name from the index. Only when the index has settled without the id does it request
`GET /endpoints/{id}` or `GET /destinations/{id}`:
- 200: its name is used (the index was out of date)
- 404: the three blocks are replaced by "Endpoint not found" or "Destination not found" and "Clear filter"
- another failure: the short id is shown, and the blocks work as usual

It uses `EmptyState`, not `NotFoundState`, whose text blames retention. Endpoints and destinations are never deleted.

**D16. States per block.**

| Block | Loading | Empty | Error |
|---|---|---|---|
| KPIs | six skeleton tiles | zeros and "—" | `ErrorState`, Retry |
| Chart | skeleton of the chart's height | "No activity in this window" when no event and no delivery | `ErrorState`, Retry |
| Needs attention | skeleton rows | "No dead letters" | `ErrorState`, Retry |

A failed poll keeps the data and shows no error, as in the lists: the age in the top bar keeps growing.

**D17. Testing Recharts.** In jsdom every element measures 0 × 0, so `ResponsiveContainer` draws nothing, even with
`initialDimension` (checked). Therefore:
- the transform, ticks, partial flags and KPIs are tested as pure functions, and most of the coverage is there
- `DeliveriesChart` takes optional `width` and `height`; with them it renders without the container. One small test checks
  the bars, the faded buckets and the keyboard tooltip
- page tests read the numbers through the table view, and never look at SVG

## Risks / Trade-offs

- [`from` uses the browser's clock and the window ends at the server's now, so clock skew changes the length] → small for
  a self-hosted tool. A browser more than an hour ahead gets a 422 on 1h, and its `detail` is shown.
- [The 1h window has at most two hourly bars, usually both partial] → the API has no smaller bucket. The KPIs are the
  useful part there.
- ["Open deliveries" counts only those created in the window, so an old paused delivery is missing from 1h] → the note
  under the chart explains the anchoring, and the Deliveries tabs show all of them.
- [Retries can't be compared with deliveries: attempts count by start time, deliveries by creation] → the tile compares
  attempts only with attempts.
- [With Live off, a replay from the sheet doesn't change the numbers] → Live off means paused. The dead letters do refresh.
- [After a filter change the old numbers are visible for a moment under the new filter] → dimmed and busy (D8).
- [7d and the default retention have the same length, so the first buckets can lose rows] → the API doesn't expose the
  retention, so the screen can't mark it. It affects at most the oldest edge of the chart.

## Migration Plan

Frontend only. The `dashboard` route switches from the placeholder to `DashboardPage`, and `DashboardScreen` is removed.
Rollback is reverting the change.

## Open Questions

- **Q1 (RESOLVED: recommended default accepted). Day buckets with the 1h window.**
  - *Recommended default:* disable Day, and switch to Hour when 1h is chosen. The roadmap asks to disable invalid
    combinations, and this is the only useless one.
  - *Alternative:* allow it, as the API does.
- **Q2 (RESOLVED: recommended default accepted). Polling interval of the statistics.**
  - *Recommended default:* 15 s while Live is on.
  - *Alternative:* 4 s like the lists, or 30 s like the dead-letter count.
- **Q3 (RESOLVED: recommended default accepted). Colour of the success rate.** The prototype shows it in green at 96.1%.
  - *Recommended default:* plain text colour. Green at 40% would mislead, and thresholds would be invented.
  - *Alternative:* always green, as in the prototype.
- **Q4 (RESOLVED: recommended default accepted). Series in the stack.** The prototype draws four, with "Other". The brief says "stacked by status", which is six.
  - *Recommended default:* four. Pending and cancelled are two close greys, and the tooltip and table list all six.
  - *Alternative:* six series.
- **Q5 (RESOLVED: recommended default accepted). Stack order.**
  - *Recommended default:* Succeeded, Other, Retry scheduled, Dead letter, for colour-blind separation (D10).
  - *Alternative:* the prototype's order, with Other on top.
- **Q6 (RESOLVED: recommended default accepted). Chart / Table switch.** Not in the prototype.
  - *Recommended default:* a visible switch.
  - *Alternative:* a table only for screen readers.
- **Q7 (RESOLVED: recommended default accepted). "Needs attention" with an endpoint filter.**
  - *Recommended default:* no list; explain it and link to the endpoint's failed events.
  - *Alternative:* keep the global list, labelled "all endpoints". It would ignore a filter that everything else follows.

### Source notes (no blocking mismatch)

- The design was checked in the exported prototype (`docs/design/project/Webhook Observatory.dc.html`, lines 190–216 and
  477–489), not in the live Claude Design project.
- ROADMAP P7 says 7d by hour is 168 buckets. An unaligned window touches 169. Both are far below 744.
- The prototype draws 24 bars for 24 h. The API normally returns 25.
- CLAUDE.md and the brief say "one endpoint **or** one destination". The API accepts both and combines them.
- The prototype's legend has "Events received", but its bars have no line. The brief asks for a line or thin bars.
- EXPLORE §8 suggests 5–10 s for dead letters. CLAUDE.md sets 3–5 s for lists in Live mode, so it uses the shared 4 s. No
  source gives an interval for the statistics.
- EXPLORE §15 asks which default window and bucket to use. The brief answers it: 24h by hour.
- The brief asks for loading, empty and error states, but the prototype draws none for this screen.
