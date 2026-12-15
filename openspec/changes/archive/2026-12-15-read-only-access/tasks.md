## 0. Preconditions

- [x] 0.1 Lucas has answered "Decisions for Lucas"; update spec and design first if an answer differs from the recommendation

## 1. Types

- [x] 1.1 `npm run gen:api` against a backend at `4afcf77` or later, and update the commit in `README.md`. `typecheck`, `test` and `check:api` pass with no other change

## 2. Session and Connect

- [x] 2.1 `access` in `Session` (D1): saved, restored, and `admin` when missing or unknown. Tests for both storages
- [x] 2.2 Connect validates with `GET /api/v1/access` and saves the answer (D2). Update its tests; add both kinds of key and a 404 from an older backend
- [x] 2.3 `seedSession` in `src/test/session.ts` accepts an `access`

## 3. Wrappers

- [x] 3.1 `write-access.tsx`: `useReadOnly`, `WriteButton`, `WriteSwitch` (D3)
- [x] 3.2 Tests: identical to `Button` and `Switch` as admin; as read-only, click, Enter and Space do nothing, it takes the focus, and the reason is its description

## 4. Screens

- [x] 4.1 Projects and project (D4)
- [x] 4.2 Endpoint, with the combobox (D5)
- [x] 4.3 Destination, with the form (D5)
- [x] 4.4 Event, deliveries list, delivery page and sheet
- [x] 4.5 The "Read-only" label in the top bar (D6)

## 5. Tests across screens

- [x] 5.1 The sweep of D7 over every route
- [x] 5.2 The destination form as read-only: values visible, Enter sends nothing
- [x] 5.3 Reading still works: filters, Load more, the sheet, body download, copy buttons

## 6. Finish

- [x] 6.1 `typecheck`, `lint`, `format:check`, `test` and `build` pass
- [x] 6.2 By hand with both keys, with the keyboard only, and at 390 px
- [x] 6.3 `CLAUDE.md` (how a key is validated; use `WriteButton` for anything that writes), `docs/ROADMAP.md` (P12)
- [x] 6.4 `openspec validate read-only-access --strict` passes; show Lucas the diff summary before archiving
