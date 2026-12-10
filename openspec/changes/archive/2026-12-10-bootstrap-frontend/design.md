## Context

The repo root already contains `CLAUDE.md`, `docs/`, `openspec/`, `.claude/` and the untracked Claude Design export
`docs/design/` (HTML prototype, `support.js`, uploads). There is no `package.json`, no
`.gitignore` and no commits yet. The backend (FastAPI, separate repo, read only) runs locally at
`http://localhost:8000`, serves its schema at `/openapi.json`, and is at commit `b21b7cd`, which matches the copy of
`docs/EXPLORE_RESULT.md`. Local toolchain: Node 22.13, npm 11, Windows (Git Bash / PowerShell), so every script
must be cross-platform.

Stack and conventions are fixed by `CLAUDE.md`; approved extra dependencies and font loading by
`docs/DESIGN_HANDOFF.md` section 6. Open choices are listed in the proposal's "Decisions for Lucas"; this design
assumes the recommended option for each and notes what changes if it is declined.

## Goals / Non-Goals

**Goals:**
- `npm run dev` serves a placeholder page on `http://localhost:5173`.
- `npm run typecheck`, `lint`, `test` and `build` all pass on a clean checkout.
- `npm run gen:api` reproducibly regenerates `openapi.json` + `src/api/schema.ts` on any OS.
- The structure in `CLAUDE.md` ("Project structure (target)") is started, so P1/P2 slot in without moving files.

**Non-Goals:**
- Design tokens, fonts, status mapping, common components (P1).
- API client, `problem.ts`, auth/key storage, Connect screen, app shell, real routes (P2).
- Any use of the generated types beyond compiling them.
- CI, Storybook, deployment, Docker.

## Decisions

### D1. Scaffold manually, not with `npm create vite` in place
`create-vite` refuses or prompts on a non-empty directory, and its "remove existing files and continue" option
would delete `docs/`, `openspec/`, `.claude/`, `CLAUDE.md` and the design bundle. Options considered:
- **Manual scaffold (chosen):** write `package.json`, `index.html`, `vite.config.ts`, `tsconfig*.json`,
  `src/main.tsx`, `src/App.tsx` by hand from the current `react-ts` template, then `npm install` the packages.
  Fully controlled, nothing outside the new files is touched.
- Scaffold into a temp dir (`npm create vite@latest <tmp> -- --template react-ts`) and copy files over: acceptable
  fallback, but it drags in template boilerplate (logos, `App.css`, demo counter) that has to be deleted, and any
  file that collides (`README.md`, `.gitignore`) must be merged by hand. Never copy with overwrite.
Before the first write, check that none of the target files exist; after scaffolding, `git status` must show the
protected paths unchanged.

### D2. TypeScript: project references, strict, `@/` alias
Keep Vite's layout: `tsconfig.json` (references only), `tsconfig.app.json` (`src`, DOM libs, `strict: true`,
`noUncheckedIndexedAccess: true`, `noUnusedLocals/Parameters`, `verbatimModuleSyntax`), `tsconfig.node.json`
(`vite.config.ts`, `scripts/`). `paths: { "@/*": ["./src/*"] }` in `tsconfig.app.json` **and** in the root
`tsconfig.json` (shadcn CLI reads the root), and `resolve.alias` in `vite.config.ts`. Each project sets `noEmit: true`, so `typecheck` = `tsc -b` and `build` = `tsc -b && vite build`.
`noUncheckedIndexedAccess` is stricter than the template: it catches unchecked `items[0]` on paginated lists.

### D3. Tailwind v4 + shadcn init (dark only)
Tailwind v4 via `@tailwindcss/vite`; CSS entry `src/styles/globals.css` with `@import "tailwindcss"`. Run
`npx shadcn@latest init` (style: new-york or the current default; base colour: neutral; CSS variables: yes),
which writes `components.json`, `src/lib/utils.ts` (`cn`) and the theme variables. Then make it dark-only:
- move the dark variable values into `:root` and delete the light set and the `.dark` block (or keep `.dark` on
  `<html class="dark">` permanently; chosen: single `:root` set, no theme switching code at all);
- `color-scheme: dark` on `:root`.
Aliases in `components.json`: `components → @/components`, `ui → @/components/ui`, `lib → @/lib`,
`hooks → @/hooks`. Tailwind scanning must ignore the design bundle: it is tracked in git, so v4 auto detection would
scan it; add `@source not "../../docs/design";` to `src/styles/globals.css`.
P1 replaces shadcn's neutral values with the handoff tokens; no hex is written by hand in P0.
Alternative (Tailwind v3 + `tailwind.config.js`): only if shadcn v4 support breaks; it is the older path.

### D4. Routing and data providers
`src/main.tsx` renders `<App />` in `StrictMode`. `src/App.tsx` composes `QueryClientProvider` (one
`QueryClient` from `src/api/query-client.ts`, conservative defaults: `retry` off for 4xx comes in P2, so P0 keeps
TanStack defaults except `refetchOnWindowFocus: false`) and `RouterProvider`. Router: React Router (library /
data mode) `createBrowserRouter` in `src/routes/router.tsx` with a single `/` route rendering
`src/features/placeholder/PlaceholderPage.tsx` (product name, "P0 bootstrap" text, API base URL read from
`import.meta.env.VITE_API_BASE_URL`, one lucide icon to prove the icon setup). Not framework mode: we have no SSR
and want a plain SPA. Devtools: `ReactQueryDevtools` is rendered behind `import.meta.env.DEV` using a lazy
import, so it is excluded from the production bundle.

### D5. Recharts installed but unused
Installed now to fix the stack early (CLAUDE.md lists it); first used in P7. No import in P0, so it is tree-shaken
out of the bundle. Acceptable cost: one unused dependency for several phases.

### D6. Approved extra dependencies deferred
`sonner`, `react-hook-form`, `zod`, `@hookform/resolvers` and the `@fontsource` packages are installed in the
phase that uses them (P1 fonts and toasts via `shadcn add sonner`; P2 forms). Reason: shadcn's `add` commands
pull these in with versions it is tested against, and P0 stays free of unused code. If Lucas prefers them in P0,
it is one extra `npm install` task with no other impact.

### D7. Testing setup
Vitest configured inside `vite.config.ts` (`test: { environment: "jsdom", setupFiles: ["src/test/setup.ts"],
globals: false, css: false, include: ["src/**/*.test.{ts,tsx}"] }`) with `/// <reference types="vitest/config" />`.
`src/test/setup.ts` imports `@testing-library/jest-dom/vitest` and runs `cleanup` after each test. A shared
`src/test/render.tsx` helper wraps UI in a fresh `QueryClient` + `MemoryRouter`, so later phases reuse it.
P0 test: the placeholder page renders its heading. `npm run test` = `vitest run` (single run, CI-friendly);
`test:watch` = `vitest`.

### D8. ESLint flat config
`eslint.config.js` from the Vite template: `@eslint/js` recommended, `typescript-eslint` recommended (type-aware
`recommendedTypeChecked` is a later option), `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`.
Global ignores: `dist`, `coverage`, `src/api/schema.ts` (generated), `src/components/ui/**` lint stays on (shadcn
files are ours after `add`) but `react-refresh/only-export-components` is turned off there because shadcn files
export variants. Also ignore `docs/design/**`. `lint` = `eslint .` (fails on errors;
`--max-warnings 0` to keep warnings from piling up). If Prettier is accepted, add `eslint-config-prettier` last
and a `format` / `format:check` script; `.prettierignore` covers `src/api/schema.ts`, `openapi.json`, `docs/`,
the design bundle and lockfile.

### D9. `gen:api` as a small Node script
`scripts/gen-api.mjs` (no new dependency, Node ≥ 22 built-in `fetch`):
1. `url = process.env.OPENAPI_URL ?? "http://localhost:8000/openapi.json"`.
2. Fetch; on network error or non-2xx, exit 1 with a clear message ("is the backend running?") and leave existing
   files untouched.
3. Parse JSON, write `openapi.json` pretty-printed (2-space, trailing newline) so diffs are readable.
4. Run `openapi-typescript` programmatically (`openapiTS` + `astToString`) on the parsed schema and write
   `src/api/schema.ts` with a "generated, do not edit" header.
A shell one-liner (`openapi-typescript $OPENAPI_URL -o ...`) was rejected: `$VAR` defaulting isn't portable to
Windows `cmd`, and it would not also save `openapi.json`. The `cross-env` package was rejected as unnecessary.

### D10. Environment and ignores
`.env.example`: `VITE_API_BASE_URL=http://localhost:8000` plus a commented `OPENAPI_URL` line. `src/vite-env.d.ts`
declares `ImportMetaEnv { readonly VITE_API_BASE_URL?: string }`. `.gitignore`: `node_modules`, `dist`,
`coverage`, `*.local`, `.env`, `.env.*`, `!.env.example`, editor/OS noise and `*.tsbuildinfo`. `docs/design/` is
tracked (decision 4). `.claude/` is left as is (not ignored; Lucas decides what to commit).

### D11. Docs and OpenSpec config
New root `README.md`: purpose, prerequisites (Node 22, backend with `CORS_ORIGINS=http://localhost:5173`),
commands, env vars, "API types match backend commit `b21b7cd`", link to `docs/`. `docs/README.md` already
records the `EXPLORE_RESULT.md` commit; it is not edited. `openspec/config.yaml` gets a `context:` block that
summarises `CLAUDE.md` (stack, commands, structure, API rules headline, UI conventions headline, English only,
Conventional Commits) and points to `CLAUDE.md` as authoritative, so it doesn't drift into a second copy.

## Risks / Trade-offs

- [`create-vite` / shadcn CLI overwrite or prompt on existing files] → manual scaffold (D1); run `shadcn init`
  only after `package.json`, `tsconfig` and the CSS entry exist; review `git status` after every CLI step.
- [Backend not running when generating types] → task checks `curl http://localhost:8000/health` first. Fallback:
  start it with `../backend/compose.yaml` (Lucas runs it; we never write in `../backend`). Last resort: export the
  schema by reading it from a running instance elsewhere, never hand-write `schema.ts`. If none works, the task is
  left open and the change is not archived; everything else in P0 can still be completed.
- [Generated `schema.ts` trips strict lint/type rules] → excluded from ESLint; it is still type-checked, and
  `openapi-typescript` output is strict-clean.
- [shadcn CLI and Tailwind v4 versions moving] → pin exact versions via the lockfile; record the shadcn style in
  `components.json`.
- [Windows path / line-ending issues in scripts] → scripts are Node, not shell; use `path`/`URL` APIs.
- [Unused Recharts dependency] → accepted (D5).

## Migration Plan

Not applicable (greenfield). Rollback: delete the files listed in the proposal's Impact section; protected paths
are never modified.

## Open Questions

See "Decisions for Lucas" in `proposal.md` (Prettier, extra deps timing, Tailwind version, design bundle in git,
Node pin, CI). Tasks are written for the recommended answers; the ones that depend on a decision are marked.
