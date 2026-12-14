## Why

`/projects` and `/projects/:id` are still placeholders, so a new instance can't be set up from the UI, and links to a
project (from an event, from the replay dialog) lead nowhere. Projects (roadmap phase P8) is the first setup screen and
the frame that Endpoints (P9) and Destinations (P10) plug into.

## What Changes

- **Projects list** at `/projects`: name, description and created, newest first, with "Load more".
- **New project dialog**: name and optional description, with the server's 422 errors under the fields. On success it opens
  the new project.
- **Project detail** at `/projects/:id`: name and description with inline edit (the PATCH has only the changed fields), and
  three tabs stored in the URL: Endpoints, Destinations and Events.
- **Endpoints and destinations tables** with the columns of the design, each row linking to its detail route.
- **Events tab**: the existing Events list limited to the project, with Live and "Load more", and a link to the Events
  screen with the same filter.
- **Setup guide** in the empty states: project → endpoint → destination → link, with the steps already done marked from
  real data.
- **Creating endpoints and destinations is not part of P8.** There are no buttons for it. Until P9 and P10 add them, the
  guide shows the API request to use.
- **Breadcrumb:** a project's detail route shows its name instead of its short id.

Non-goals:
- creating, editing, enabling or revoking endpoints, and the one-time token dialog (P9)
- creating or editing destinations (P10), and linking them to endpoints (P9)
- the `/endpoints/:id` and `/destinations/:id` screens, which stay placeholders
- deleting projects, searching or sorting them, and per-project counts or statistics (not in the API)
- any new npm dependency

## Capabilities

### New Capabilities
- `projects-list`: the list screen, pagination and states.
- `project-create`: the New project dialog, validation, server errors and what happens after creating.
- `project-detail`: loading one project, its header, inline edit, tabs and states.
- `project-resources`: the endpoints and destinations tables, the Events tab, and the missing create actions.
- `project-setup-guide`: the four steps, how each one is checked, and where the guide is shown.

### Modified Capabilities
- `app-shell`: breadcrumbs show a project's name, and lists of configuration don't poll in Live mode.
- `name-resolution`: creating or renaming a project refreshes the name index and the filter options.
- `events-list`: the list can be embedded in another screen with a fixed filter.

## Impact

- New:
  - `src/features/projects/`: pages, dialog, header, tables, setup guide, pure helpers, and tests
  - `src/api/hooks/use-projects.ts` and `src/api/hooks/use-project-resources.ts`
  - `src/components/ui/textarea.tsx`, added with the shadcn CLI (no dependency)
- Changed:
  - `src/features/events/EventsPage.tsx`: its list moves to a reusable `EventsList.tsx`, with the same behaviour
  - `src/routes/router.tsx`, `src/routes/handle.ts`, `src/components/shell/Breadcrumbs.tsx`
  - `src/features/placeholder/screens.tsx`, `src/test/fixtures.ts`, `docs/ROADMAP.md`
- API calls (no backend changes): `GET` and `POST /api/v1/projects`, `GET` and `PATCH /api/v1/projects/{id}`,
  `GET /api/v1/projects/{id}/endpoints`, `GET /api/v1/projects/{id}/destinations`,
  `GET /api/v1/endpoints/{id}/destinations` (setup guide only), `GET /api/v1/events`.
- Dependencies: none new. `react-hook-form`, `zod` and `@hookform/resolvers` are already installed.
