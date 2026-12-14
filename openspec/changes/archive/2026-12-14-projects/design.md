## Context

`/projects` and `/projects/:id` render placeholders. What exists already:
- **P3:** the Events list (`EventsPage`, `EventsTable`, the Live merge) and `LoadMore`.
- **P4/P5:** the mutation pattern of `ReplayDialog` (in-flight lock, outcome banner, request id) and tabs in the URL.
- **P2:** `applyToForm` / `toFormErrors`, the query keys for projects and their endpoints and destinations, and the name
  index, which caches every project with its endpoints and destinations for 5 minutes.
- **Connect:** the only form so far, with `react-hook-form` and `zod`.

Facts about the API, from `openapi.json` and the backend at `b21b7cd` (the commit this repo matches):
- A project has `id`, `name`, `description` (nullable), `created_at` and `updated_at`. There is no delete and no count.
- `name` is 1–120 characters, not unique and **not trimmed**: the API accepts `" "`.
- `description` has no length limit. On PATCH, omitted means unchanged and `null` clears it. `""` is also accepted, and it
  is stored as an empty string, not as null.
- On PATCH, `name: null` is a 422, although the generated type `ProjectUpdate` allows it.
- `POST /projects` is not idempotent. PATCH is: the last write wins per field.
- The lists are cursor based, newest first, with no filter. Endpoints include the revoked ones.
- A destination's linked endpoints can't be asked for (G8). Only an endpoint's destinations can.

## Goals / Non-Goals

**Goals:**
- The layout of the prototype's "Projects" and "Project detail" screens, with the states it doesn't draw.
- A setup guide whose steps tell the truth, from data the API provides.
- Clear places for P9 and P10 to add their actions, and no button that does nothing before that.

**Non-Goals:**
- See the proposal. Also: no change to what the Events screen shows or requests.

## Decisions

**D1. Module layout.** In `src/features/projects/`:
- pages: `ProjectsPage.tsx`, `ProjectDetailPage.tsx`
- `ProjectsTable.tsx`, `NewProjectDialog.tsx`, `ProjectFields.tsx` (the two inputs, shared by both forms),
  `ProjectHeader.tsx` (view and edit), `ProjectTabs.tsx`, `EndpointsTab.tsx`, `DestinationsTab.tsx`,
  `ProjectEventsTab.tsx`, `SetupGuide.tsx` (presentational)
- pure: `project-form.ts` (schema, create body, patch), `setup-steps.ts`
- hook: `use-setup-progress.ts`

Data hooks go in `src/api/hooks/use-projects.ts` (list, detail, create, update) and `use-project-resources.ts`
(paginated endpoints and destinations).

**D2. Paginated queries, separate from the index.** The three lists use infinite queries with `limit` 50 and "Load more".
Their keys are `projects.list({ limit: 50 })`, `projects.endpoints(id, { limit: 50 })` and
`projects.destinations(id, { limit: 50 })`. The index keeps its `{ all: true }` entries, which hold plain arrays, so the
two can't share an entry. They do share the prefix, so one invalidation refreshes both.
*Alternative:* show the index's complete lists. Rejected: it loads every page before showing the first row, and CLAUDE.md
asks for "Load more".

**D3. No polling.** Projects, endpoints and destinations change only when someone edits them, so these lists don't poll in
Live mode (Q1). They are stale at once: opening the screen or a tab shows the cached rows and refetches. Each screen
reports its update to the Live context, so the age in the top bar is that of the visible list. The Events tab polls as
the Events list does. The `app-shell` spec says that every list uses the Live interval, so it changes.

**D4. Create.** `POST /projects`, then:
1. write the response to `projects.detail(id)`
2. invalidate `projects.lists()`, which covers the list, the index's project names and the options of the Events filter
3. close the dialog and go to `/projects/<id>`, where the guide shows the next step (Q2)

The index then finds the new project and loads its endpoints and destinations by itself.

A `ref` locks the submit, as in `ReplayDialog`, because `isPending` changes only after a render and a double click would
create two projects. After a network error the project may exist, so the dialog says so and the list is refetched.

**D5. Form rules.**

| Field | Rule before sending |
|---|---|
| Name | trimmed, then 1–120 characters, counted as code points like the API does |
| Description | sent as typed. Empty or only spaces becomes `null` |

Trimming is stricter than the API, which would accept a blank name that can't be seen or clicked in a list. There is no
limit for the description, since the API has none.

The description is a `Textarea`, not the one-line input of the prototype. The API accepts line breaks, and an `<input>`
removes them, so editing only the name of such a project could change its description without notice. It comes from the
shadcn CLI. The CLI may offer to overwrite `button.tsx` (answer no) and import `cn` from a package: change the import to
`@/lib/utils` and uninstall that package.

**D6. Inline edit and the PATCH body.** "Edit" replaces the name and description in the header with the form. The values
at that moment are the base. `toProjectPatch(base, values)` returns only what differs:
- a field the user didn't touch is never sent, even if its stored value has spaces around it
- a cleared description is `null`, and it is not a change if it was already empty
- `name` is never `null`
- with nothing changed there is no request: Save only closes the form

If the project is refetched while editing, the form keeps its base. Only edited fields are sent, so another person's change
to the other field survives. The form is keyed by project id, so going to another project never carries text over.

On success: cancel a running GET of the project, write the response to `projects.detail(id)` and invalidate
`projects.lists()`. The detail is not invalidated, because that prefix also holds its endpoints and destinations, which a
rename doesn't change.

**D7. Errors of both forms.** The mutations set `errorToast: false` and show errors in place:

| Result | Shown as |
|---|---|
| 422 on `name` or `description` | under the field, with the focus on the first one |
| 422 without a known field | danger banner: `detail`, the messages, and the request id |
| 404 (edit) | the "Project not found" state |
| other status | danger banner: `detail` and the request id |
| no response | warning banner. Create: "may or may not have been created, check the list". Edit: "saving again is safe" |

401 stays global. Typed text is always kept. While a request runs, the dialog can't be closed. A click outside never
closes it, because it would throw away what was typed; Escape, the X and Cancel do.

**D8. Detail states.** `/projects/:id`:
- not a UUID: "Project not found", without a request (the API would answer 422)
- 404: "Project not found" with a link to Projects. It uses `EmptyState`, not `NotFoundState`, whose text blames
  retention: projects are never deleted. A 404 wins over cached data.
- another error without data: `ErrorState` with Retry
- The tabs mount once the project has loaded, so a wrong id gives one 404 and not three.

**D9. Tabs.** `?tab=endpoints|destinations|events`. Endpoints is the default and is left out. Like the tabs of an event,
changing tab replaces the history entry, so Back leaves the project. Activation is manual: with the arrow keys, passing
over a tab would otherwise send its requests. Only the selected tab is mounted.

**D10. Tables.** Columns follow the brief, which wins over the prototype for content:

| Endpoints | Destinations |
|---|---|
| Name | Name |
| Status (`StatusBadge`) | URL (mono, truncated, full value in the title) |
| Token (`Ab3dE9xQ••••`) | Status |
| Signed (Yes / No) | Timeout (`10.0 s`) |
| Dedup header (mono, or "—") | Max attempts |
| Created | Auth header (mono name, or "none") |
| | Created |

The name is the row's link and covers the row, as in the Events list. It opens `/endpoints/:id` or `/destinations/:id`,
still placeholders until P9 and P10. The event and delivery details already link there. Revoked endpoints stay in the
list: the API returns them, and their events still exist.

**D11. Events tab.** The list of `EventsPage` (queries, Live merge, gap notice, states, "Load more") moves to
`EventsList`, which takes the API query, the empty content and an optional "show latest" callback. The page keeps its
title, filters and URL state, and its tests pass unchanged. The tab renders `EventsList` with `project_id` only, plus "Open
in Events", which leads to `/events?project_id=<id>` for more filters (Q3).

The prototype has only a box with the text "Events list pre-filtered to project: shop-prod" and a link. It reads as a
placeholder, and the brief and the roadmap ask for the pre-filtered events.

**D12. Setup guide.** `SetupGuide` is an ordered list of four steps, inside empty states only:

| Where | When | Project step |
|---|---|---|
| Projects list | there are no projects | current, with "Create project" |
| Endpoints tab | the project has no endpoints | done |
| Destinations tab | the project has no destinations | done |
| Events tab | no events, and a step is not done | done |

It is not a card above the tabs. A project that only stores webhooks needs no destination, and a permanent "finish the
setup" would nag it. Next to an empty table the guide answers the question the user has at that moment.

Each step is `done`, `todo` or `unknown`. The first one that isn't done is the current step, unless an earlier one is
unknown.
- **Endpoint:** done if a loaded endpoint isn't revoked, because a revoked one can't receive. If all loaded ones are
  revoked and there are more pages, it is unknown.
- **Destination:** done if there is any, also a disabled one.
- **Link:** checked only when both are done, with `GET /endpoints/{id}/destinations` for the 5 newest endpoints that aren't
  revoked. One link is enough. If none has a link and there are more endpoints, it is unknown (Q4).
- Loading and failed checks are unknown. They show no error, because the guide is help, not data.

The link request reuses `useLinkedDestinations` and its key, so P9's link action will refresh the step. Only the Events tab
can reach that check: in the other two, a resource is missing.

**D13. Creating endpoints and destinations before P9 and P10.** The prototype has "+ New endpoint" and "+ New destination"
at the right of the tabs. P8 renders neither of them, not even disabled. The current step of the guide shows the request
to use instead, with a copy button (Q5):
- endpoint: `POST /api/v1/projects/<id>/endpoints`, with a warning that the response shows the ingest URL only once
- destination: `POST /api/v1/projects/<id>/destinations`
- link: `PUT /api/v1/endpoints/{endpoint_id}/destinations/{destination_id}`

This is one requirement in `project-resources` ("Creating endpoints and destinations through the API"), so that the later
changes modify it and then remove it. Where they plug in:

| Change | Adds | Replaces |
|---|---|---|
| P9 `endpoints` | "New endpoint" at the right of the tabs, on the Endpoints tab | the request in the guide's endpoint step, by the same action |
| P9 `endpoints` | linking, on the endpoint's screen | the request in the link step, by a link to that screen |
| P10 `destinations` | "New destination" at the right of the tabs, on the Destinations tab | the request in the destination step, by the same action |

Every step already has an `action` slot, which P8 uses for "Create project". After creating, P9 and P10 invalidate
`projects.endpoints(id)` or `projects.destinations(id)`. Without params those keys are prefixes, so they cover the table and
the index. The right of the tab row isn't empty in P8: the Events tab uses it for "Open in Events".

**D14. Breadcrumb.** The detail route shows "Projects / shop-prod", as in the prototype. The crumb reads the cached project
and never requests it. Until it is there, or if it doesn't exist, the short id is shown. Long names are truncated. The
route's handle says that its id is a project, so P9 and P10 can extend it to "shop-prod / shopify-orders".

**D15. States per view.**

| View | Loading | Empty | Error |
|---|---|---|---|
| Projects list | skeleton rows | setup guide | `ErrorState`, Retry |
| Project | skeleton header and table | – | `ErrorState`, Retry, or not found (D8) |
| Endpoints, Destinations | skeleton rows | "No endpoints yet" / "No destinations yet" with the guide | `ErrorState`, Retry |
| Events tab | as the Events list | the guide, or "No events yet" | as the Events list |

A failed "Load more" keeps the rows. A failed background refetch keeps them too.

## Risks / Trade-offs

- [The project page and the index can both load the same endpoints] → the requests are small and local. The index loads
  only when the Events tab or another screen needs names.
- [With Live on, the lists of P8 don't update by themselves] → they refetch when opened, and the age in the top bar shows
  how old they are (Q1).
- [Refetching an infinite list repeats every loaded page] → with 50 rows per page, a setup list rarely has a second one.
- [A project created through a lost response can be created twice] → the dialog says it may exist, and the list is
  refetched. Names aren't unique, so the API can't detect it.
- [Until P9 and P10, the next step after creating a project is outside the app] → the guide gives the exact request. The
  alternative was a button that does nothing.
- [Moving the Events list could break it] → the move changes no behaviour, and the existing tests must pass unchanged.
- [The link step misses a link on an older endpoint] → it is then unknown, never "to do".

## Migration Plan

Frontend only. The two routes switch from placeholders to pages, and `ProjectsScreen` and `ProjectDetailScreen` are removed.
Rollback is reverting the change.

## Open Questions

- **Q1 (RESOLVED: recommended default accepted). Do the projects, endpoints and destinations lists poll in Live mode?** CLAUDE.md says lists in Live mode poll every
  3–5 s.
  - *Recommended default:* no. They change only by hand, and they refetch when opened (D3).
  - *Alternative:* poll them every 4 s like the other lists.
- **Q2 (RESOLVED: recommended default accepted). What happens after creating a project?** The prototype only closes the dialog.
  - *Recommended default:* open the new project, where the guide shows the next step.
  - *Alternative:* stay in the list, with the new project on top.
- **Q3 (RESOLVED: recommended default accepted). What does the Events tab show?**
  - *Recommended default:* the real list for the project, with Live, "Load more" and "Open in Events" (D11).
  - *Alternative:* only the link, as drawn in the prototype, or the 10 latest events without paging.
- **Q4 (RESOLVED: recommended default accepted). Is the "link" step checked?** It costs up to 5 requests, only in an empty Events tab.
  - *Recommended default:* yes. A missing link is the likeliest reason for events without deliveries.
  - *Alternative:* show the step as text, without a state.
- **Q5 (RESOLVED: recommended default accepted). How does the guide handle endpoints and destinations before P9 and P10?**
  - *Recommended default:* no buttons, and the API request with a copy button (D13).
  - *Alternative:* explain the step without saying how to do it, or don't release P8 before P9 and P10.

### Source notes (no blocking mismatch)

- The design was checked in the exported prototype (`docs/design/project/Webhook Observatory.dc.html`, lines 218–248, 324–334
  and 490–496), not in the live Claude Design project. It draws no loading, empty, error or first-run state for these screens.
- The prototype's destinations table has no "Created". The brief (7.8) has it, so it is shown.
- The prototype shows the timeout as `10000` without a unit, and dates as "Oct 02". The app uses `formatDuration` and relative
  times with UTC in a tooltip.
- The generated `ProjectUpdate` type allows `name: null`, but the backend rejects it. The patch type is narrower (D6).
- CLAUDE.md has PATCH rules for secrets but none for `description`. The schema and the backend confirm that `null` clears it.
- No design element needs data the API lacks. The API has no per-project counts, and the prototype doesn't show any.
