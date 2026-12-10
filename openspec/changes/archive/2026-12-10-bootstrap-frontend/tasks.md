## 0. Pre-flight (needs Lucas)

- [x] 0.1 Get answers to "Decisions for Lucas" (2026-12-10: all recommended, except decision 4 → bundle tracked at `docs/design/`) in `proposal.md` (Prettier, extra deps timing, Tailwind v4, design bundle in git, Node pin). Tasks below assume the recommended answers; tasks marked [decision N] change if declined
- [x] 0.2 Record the current state: `git status` and a listing of `docs/`, `.claude/`, `openspec/`, `docs/design/`, `CLAUDE.md`, to compare against at the end. Confirm none of the files to be created (`package.json`, `index.html`, `vite.config.ts`, `tsconfig*.json`, `src/`, `README.md`, `.gitignore`) already exist

## 1. Manual Vite + React + TypeScript scaffold

- [x] 1.1 Create `.gitignore` (node_modules, dist, coverage, `*.local`, `.env`, `.env.*`, `!.env.example`, `*.tsbuildinfo`, editor/OS files; `docs/design/` stays tracked [decision 4]) before installing anything
- [x] 1.2 Write `package.json` by hand (`"type": "module"`, `"private": true`, scripts `dev`, `build` = `tsc -b && vite build`, `preview`, `typecheck` = `tsc -b`; `engines.node >=22` and `.nvmrc` with `22` [decision 5]); do NOT run `npm create vite` in this directory (design D1)
- [x] 1.3 `npm install react react-dom` and `npm install -D vite @vitejs/plugin-react typescript @types/react @types/react-dom @types/node`
- [x] 1.4 Add `tsconfig.json` (references + `paths` for `@/*`), `tsconfig.app.json` (strict, `noUncheckedIndexedAccess`, `noUnusedLocals/Parameters`, `verbatimModuleSyntax`, `noEmit`, `paths`), `tsconfig.node.json` (vite config + `scripts/`) per design D2
- [x] 1.5 Add `vite.config.ts` (react plugin, `@` alias to `src`, dev server port 5173 with `strictPort`), `index.html` (`<html lang="en">`, title "Webhook Observatory"), `src/main.tsx`, a minimal `src/App.tsx`, `src/vite-env.d.ts` with typed `VITE_API_BASE_URL`
- [x] 1.6 Add `.env.example` with `VITE_API_BASE_URL=http://localhost:8000` and a commented `# OPENAPI_URL=http://localhost:8000/openapi.json`
- [x] 1.7 Verify: `npm run typecheck` and `npm run build` pass; `npm run dev` serves the minimal page on :5173; `git status` shows protected paths unchanged

## 2. Tailwind CSS + shadcn (dark only)

- [x] 2.1 `npm install -D tailwindcss @tailwindcss/vite` [decision 3]; add the plugin to `vite.config.ts`; create `src/styles/globals.css` with `@import "tailwindcss"` and import it in `src/main.tsx`
- [x] 2.2 Run `npx shadcn@latest init` (CSS variables: yes, base colour neutral, aliases `@/components`, `@/components/ui`, `@/lib`, `@/hooks`, CSS file `src/styles/globals.css`); check `components.json`, `src/lib/utils.ts` and the installed helpers (class-variance-authority, clsx, tailwind-merge, tw-animate-css, lucide-react)
- [x] 2.3 Make the theme dark-only (design D3): a single `:root` variable set with the dark values, remove the light set / `.dark` variant usage, add `color-scheme: dark`; no hand-written hex values
- [x] 2.4 Exclude the design bundle from Tailwind scanning with `@source not "../../docs/design";` in `src/styles/globals.css` (it is tracked) [decision 4]
- [x] 2.5 Verify: `npx shadcn@latest add button --dry-run` (or add then remove) targets `src/components/ui/`; `npm run typecheck` and `npm run build` pass; `git status` shows protected paths unchanged

## 3. Linting (and formatting)

- [x] 3.1 `npm install -D eslint @eslint/js typescript-eslint eslint-plugin-react-hooks eslint-plugin-react-refresh globals`; add `eslint.config.js` per design D8 (ignores `dist`, `coverage`, `src/api/schema.ts`, `docs/design/**`; `react-refresh/only-export-components` off for `src/components/ui/**`)
- [x] 3.2 Add `"lint": "eslint . --max-warnings 0"`; verify it passes
- [x] 3.3 [decision 1, only if Prettier accepted] `npm install -D prettier eslint-config-prettier`; add `.prettierrc`, `.prettierignore` (schema.ts, openapi.json, docs/, design bundle, lockfile), `format` and `format:check` scripts; run `npm run format` once and verify `lint` still passes

## 4. Router, TanStack Query, Recharts and placeholder page

- [x] 4.1 `npm install react-router @tanstack/react-query recharts` and `npm install -D @tanstack/react-query-devtools`
- [x] 4.2 Add `src/api/query-client.ts` (single `QueryClient`, `refetchOnWindowFocus: false`) and `src/routes/router.tsx` (`createBrowserRouter`, one `/` route)
- [x] 4.3 Add `src/features/placeholder/PlaceholderPage.tsx`: "Webhook Observatory" heading, short "P0 bootstrap" text, `VITE_API_BASE_URL` (fallback `http://localhost:8000`) in monospace, one lucide icon; Tailwind classes only, shadcn variables only
- [x] 4.4 Update `src/App.tsx` to compose `QueryClientProvider` + `RouterProvider`, and render `ReactQueryDevtools` lazily only when `import.meta.env.DEV` (design D4)
- [x] 4.5 Verify: `npm run dev` shows the placeholder with the devtools toggle; `npm run build` passes and `grep -r "react-query-devtools" dist/` finds nothing; `typecheck` and `lint` pass

## 5. Test harness

- [x] 5.1 `npm install -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event`
- [x] 5.2 Add the `test` block to `vite.config.ts` (jsdom, `src/test/setup.ts`, include `src/**/*.test.{ts,tsx}`), `src/test/setup.ts` (jest-dom matchers, cleanup) and `"types"` for vitest/jest-dom in `tsconfig.app.json`; scripts `test` = `vitest run`, `test:watch` = `vitest`
- [x] 5.3 Add `src/test/render.tsx` helper (fresh `QueryClient` with retries off + `MemoryRouter`) and `src/features/placeholder/PlaceholderPage.test.tsx` asserting the heading
- [x] 5.4 Verify: `npm run test` passes and exits (no watch); temporarily break the assertion to confirm it fails with non-zero exit, then restore; `typecheck` and `lint` pass

## 6. API type generation

- [x] 6.1 `npm install -D openapi-typescript`; add `scripts/gen-api.mjs` per design D9 (`OPENAPI_URL` default, fetch, error exit naming the URL without touching existing files, pretty-printed `openapi.json`, `src/api/schema.ts` with "generated, do not edit" header); add `"gen:api": "node scripts/gen-api.mjs"`
- [x] 6.2 Verify the failure path: run with `OPENAPI_URL=http://localhost:9/openapi.json` and confirm a non-zero exit, a clear message and no files written
- [x] 6.3 Requires the backend running: check `curl http://localhost:8000/health` returns `{"status":"ok"}` and that `../backend` is at `b21b7cd` (`git -C ../backend rev-parse --short HEAD`, read only). If the backend is down, ask Lucas to start it (`../backend/compose.yaml`); never hand-write the schema. If it can't be started, leave 6.4–6.5 open and continue with group 7
- [x] 6.4 Run `npm run gen:api`; confirm `openapi.json` and `src/api/schema.ts` exist, `schema.ts` exports `paths`/`components` with `ProblemDetail` and `ValidationProblemDetail`; run it a second time and confirm `git diff --stat` shows no change to those files
- [x] 6.5 Verify: `npm run typecheck` passes with the generated schema and `npm run lint` does not lint it

## 7. Docs and OpenSpec config

- [x] 7.1 Write root `README.md`: what the repo is (frontend only), prerequisites (Node 22, backend with `CORS_ORIGINS=http://localhost:5173`), commands, env vars, "API types match backend commit `b21b7cd`" + how to regenerate, pointer to `docs/` and `CLAUDE.md`
- [x] 7.2 Fill `openspec/config.yaml` `context:` with a concise summary of `CLAUDE.md` (stack, commands, structure, API and UI convention headlines, English only, Conventional Commits, `CLAUDE.md` is authoritative); verify `openspec instructions proposal --change bootstrap-frontend --json` shows it in `context`

## 8. Final verification

- [x] 8.1 From a clean state (`rm -rf node_modules dist` then `npm ci`): `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` all pass
- [x] 8.2 `npm run dev` shows the placeholder page on http://localhost:5173 on the dark theme
- [x] 8.3 Compare against 0.2: `docs/`, `CLAUDE.md`, `.claude/`, `docs/design/` unchanged; only `openspec/config.yaml` and this change edited under `openspec/`; no `.env` file tracked; nothing references `../backend` in code, scripts or config
- [x] 8.4 Run `openspec validate bootstrap-frontend --strict`; leave committing to Lucas (Conventional Commits, e.g. `chore: bootstrap vite react app`)
