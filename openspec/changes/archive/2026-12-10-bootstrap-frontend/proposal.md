## Why

The frontend repo has docs, a design bundle and OpenSpec, but no application: nothing builds, lints or tests, and
there are no typed API definitions. Every later phase (P1 design foundations onwards) needs a working toolchain and
`src/api/schema.ts` generated from the backend contract, so P0 sets that up once, with nothing feature-specific in it.

## What Changes

- Scaffold a Vite + React + TypeScript (strict) app in the existing repo root, with the `@/` → `src/` path alias,
  without touching `docs/`, `CLAUDE.md`, `openspec/`, `.claude/` or `docs/design/`.
- Add Tailwind CSS and run `shadcn init` (dark only, CSS variables, `src/components/ui`); add `lucide-react`.
  Design tokens are **not** part of P0 (they are P1); shadcn's default variables are a placeholder.
- Add React Router, TanStack Query (with devtools loaded in development only) and Recharts.
- Add Vitest + Testing Library + jsdom, with one smoke test of the placeholder page.
- Add ESLint (flat config, typescript-eslint, react-hooks, react-refresh).
- npm scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `gen:api`.
- `gen:api`: fetch `$OPENAPI_URL` (default `http://localhost:8000/openapi.json`), write `openapi.json` and generate
  `src/api/schema.ts` with `openapi-typescript`.
- Generate and commit the first `openapi.json` + `src/api/schema.ts` from the running backend (commit `b21b7cd`).
- `.env.example` with `VITE_API_BASE_URL=http://localhost:8000`; `.gitignore` covering `.env*` (except
  `.env.example`), `node_modules`, `dist`, coverage.
- Root `README.md`: what the repo is, commands, env, and the backend commit the API types match.
- Fill `openspec/config.yaml` `context:` with the stack and conventions from `CLAUDE.md`.
- A placeholder page at `/` rendered through the router and a `QueryClientProvider`.

## Decisions for Lucas

**Resolved 2026-12-10:** all recommendations accepted, except decision 4: the design bundle is moved to
`docs/design/` and **tracked in git** (not ignored).

1. **Prettier** (not in the approved stack). Recommendation: **add it** (`prettier` + `eslint-config-prettier`,
   plus a `format` script and `.prettierrc`), because generated shadcn files and hand-written code will otherwise
   drift in style and reviews get noisy. If declined, ESLint alone stays and no formatter runs.
2. **Approved extra dependencies timing** (`sonner`, `react-hook-form`, `zod`, `@hookform/resolvers`,
   `@fontsource/geist-sans`, `@fontsource/geist-mono`). Recommendation: **do not install them in P0**; install each
   in the phase that first uses it (fonts in P1 with the tokens, `sonner` in P1/P2 via `shadcn add sonner`, form
   libraries in P2 for the Connect form). This keeps P0 free of unused dependencies and lets the shadcn CLI pin
   compatible versions when it adds the matching components.
3. **Tailwind major version.** Recommendation: **Tailwind v4** with `@tailwindcss/vite` (what current shadcn
   targets; CSS-first config, no `tailwind.config.js`). Alternative: v3, only if a shadcn/tooling issue appears.
4. **Design bundle folder.** Recommendation was to keep it out of git. **Decided:** move it to `docs/design/`
   and track it, so the visual reference is versioned with the code. Either way it is excluded from TypeScript, ESLint, Vitest and Tailwind source scanning.
5. **Node version pin.** Recommendation: add `.nvmrc` (`22`) and `"engines": { "node": ">=22" }` (local Node is
   22.13; `gen:api` uses built-in `fetch`).
6. **CI.** Out of scope for P0 (the roadmap says "CI-less local runs"). Recommendation: a small GitHub Actions
   workflow (typecheck, lint, test, build) in P11 or whenever a remote is set up.

## Capabilities

### New Capabilities

- `dev-toolchain`: the project's build, dev server, type-check, lint and test commands, configuration (strict
  TypeScript, `@/` alias, Tailwind + shadcn dark-only setup), environment template and ignored files.
- `api-types`: generating and committing the OpenAPI snapshot and TypeScript schema from the backend, and
  recording which backend commit they match.
- `app-bootstrap`: the minimal runnable app — entry point, providers (router, query client, dev-only devtools)
  and a placeholder page.

### Modified Capabilities

(none — `openspec/specs/` is empty; this is the first change)

## Impact

- **New files:** `package.json`, `package-lock.json`, `index.html`, `vite.config.ts`, `vitest` setup,
  `tsconfig*.json`, `eslint.config.js`, `components.json`, `src/**` (entry, app, router, placeholder page, styles,
  `api/schema.ts`, `lib/utils.ts`), `scripts/gen-api.mjs`, `openapi.json`, `.env.example`, `.gitignore`,
  `README.md`.
- **Edited:** `openspec/config.yaml` (`context:` block).
- **Untouched:** `docs/`, `CLAUDE.md`, `.claude/`, `docs/design/`, `../backend` (read only).
- **Dependencies (runtime):** react, react-dom, react-router, @tanstack/react-query, recharts, lucide-react, plus
  shadcn's runtime helpers (class-variance-authority, clsx, tailwind-merge, tw-animate-css).
- **Dependencies (dev):** vite, @vitejs/plugin-react, typescript, tailwindcss, @tailwindcss/vite,
  @tanstack/react-query-devtools, vitest, jsdom, @testing-library/react, @testing-library/jest-dom,
  @testing-library/user-event, eslint + typescript-eslint + plugins, openapi-typescript, @types/node.
- **External:** `gen:api` needs the backend running on `http://localhost:8000` (no CORS needed: it runs in Node).
