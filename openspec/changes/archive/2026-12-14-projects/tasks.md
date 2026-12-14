## 1. Groundwork

- [x] 1.1 Add `textarea` with the shadcn CLI (D5): don't overwrite `button.tsx`, import `cn` from `@/lib/utils`, uninstall the
  `cn` package if the CLI added it. `package.json` and the lockfile must end unchanged
- [x] 1.2 `src/test/fixtures.ts`: the projects, endpoints and destinations of EXPLORE §12, and page builders with `next_cursor`
- [x] 1.3 Move the list of `EventsPage.tsx` to `src/features/events/EventsList.tsx` (D11): props for the API query, the empty
  content and the "show latest" callback, which by default resets the list for the same query. The existing Events tests pass
  unchanged

## 2. Pure logic

- [x] 2.1 `src/features/projects/project-form.ts` (D5, D6): zod schema, `toProjectCreate`, `toProjectPatch`, and a patch type
  where `name` can't be `null`
- [x] 2.2 Tests: blank name, 120 and 121 code points with emoji, description to `null`, line breaks kept, each field alone,
  nothing changed, untouched values with spaces, an empty description that stays empty
- [x] 2.3 `src/features/projects/setup-steps.ts` (D12): the four steps from the states of the checks, and the current step
- [x] 2.4 Tests: no project, new project, only revoked endpoints with and without more pages, unknown before the first to do,
  linked, not linked, more than 5 endpoints without a link, all done

## 3. Data hooks

- [x] 3.1 `src/api/hooks/use-projects.ts` (D2–D4, D6): `useProjectsInfinite`, `useProject`, `useCreateProject`,
  `useUpdateProject`, with the cache updates and `errorToast: false`
- [x] 3.2 `src/api/hooks/use-project-resources.ts`: `useProjectEndpointsInfinite` and `useProjectDestinationsInfinite`
- [x] 3.3 `src/features/projects/use-setup-progress.ts` (D12): turns the queries into step states, with `useLinkedDestinations`'s
  key for at most 5 endpoints
- [x] 3.4 Tests with `stubFetch`:
  - the paginated and the index entries live side by side, and a create or rename marks both as stale
  - a rename doesn't refetch the project's endpoints or destinations
  - a GET of the project that was running during the PATCH doesn't bring the old name back
  - no polling while Live is on
  - link requests: none before both resources exist, at most 5, none for revoked endpoints

## 4. Projects list and create

- [x] 4.1 `ProjectFields.tsx`: labelled name and description, errors linked with `aria-describedby`
- [x] 4.2 `NewProjectDialog.tsx` (D4, D7): in-flight lock, closing rules, focus return, field errors, banners, navigation
- [x] 4.3 `ProjectsTable.tsx` and `ProjectsPage.tsx`: header with "New project", table, "Load more", states, `reportUpdated`
- [x] 4.4 `SetupGuide.tsx` (D12, D13): steps, states in text, `aria-current="step"`, an action per step, and the API request
  with its copy button
- [x] 4.5 Router: lazy load `ProjectsPage` on `projects`, and remove `ProjectsScreen`
- [x] 4.6 Tests of the list: sample rows, "Load more" and its failure, error with Retry, first run, keyboard
- [x] 4.7 Tests of the dialog: the request body, double click sends one POST, 422 on a field and without one, 500 with the request
  id, no response, Escape while pending, outside click, focus return, and the app at the new project

## 5. Project detail

- [x] 5.1 `ProjectDetailPage.tsx` (D8): invalid id, 404, error, skeleton, keyed by project id
- [x] 5.2 `ProjectHeader.tsx` (D6, D7): view with line breaks and limited height, edit form, focus, 404 to the not-found state
- [x] 5.3 `ProjectTabs.tsx` (D9): tab in the URL with `replace`, manual activation, the right side of the row
- [x] 5.4 `EndpointsTab.tsx` and `DestinationsTab.tsx` (D10): tables, "Load more", states, guide when empty, `reportUpdated`
- [x] 5.5 `ProjectEventsTab.tsx` (D11): `EventsList` with `project_id`, "Open in Events", guide or "No events yet"
- [x] 5.6 `handle.ts` and `Breadcrumbs.tsx` (D14): the project's name from the cache, without requests
- [x] 5.7 Router: lazy load `ProjectDetailPage` on `projects/:id`, and remove `ProjectDetailScreen`

## 6. Detail tests

- [x] 6.1 Not found, malformed id and server error, with no requests for the tabs
- [x] 6.2 Edit: PATCH body for each field, cleared description, no change, cancel, refetch while editing, field error, no
  response, 404, focus return
- [x] 6.3 After a rename: the header, the breadcrumb, the projects list and the Project filter of `/events` show the new name
- [x] 6.4 Tabs: deep link, unknown value, Back to the list, return from an event, arrow keys send no request
- [x] 6.5 Tables: the samples of EXPLORE §12, row links, "Load more", an error in one tab only
- [x] 6.6 Events tab: only `project_id` in the request, Live adds a row, link to `/events?project_id=<id>`
- [x] 6.7 Guide: each empty tab, not linked, all done, failed check, and no create or link button on any tab
- [x] 6.8 Breadcrumb: short id while loading and on 404, then the name, and no extra request

## 7. Verify

- [x] 7.1 `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` pass. Format only the files this change touches,
  and check them with `prettier --check --end-of-line auto` (the checkout has CRLF line endings)
- [x] 7.2 Compare with the prototype's "Projects", "Project detail" and "New project" at 1280 px and 1100 px, and check the
  keyboard paths of the dialog, the edit form and the tabs
- [x] 7.3 Manual check against the running backend:
  - create a project with and without a description, rename it, and clear its description
  - follow the guide with the API requests it shows, until a webhook appears in the Events tab
  - a revoked endpoint and a disabled destination in the tables
  - stop the API during a create and during an edit
- [x] 7.4 `docs/ROADMAP.md`: mark P8 as done, and note in P9 and P10 what they replace (D13)
