# SYS-003: Copy the styling foundation and design-sync

- **Status:** Completed (2026-12-03, build run 2; autopilot)
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** `RULES.md` §6; [ADR-001](../../adr/ADR-001-system-webapp-architecture.md) D1, D6; `.rules/design/` plans 01–03
- **Depends on:** SYS-001, SYS-002
- **Gates:** none
- **Copies from the admin app:** `src/styles/` (`variable.scss`, `layout.scss`, `style.scss`, `fonts.scss`, `icons.scss`, `fonts/`, `vendor/mdi-icons.scss`), `.rules/design/output/scss/`, the `design:*` scripts, `tests/styles/design-sync.test.js`, `tests/styles/reduced-motion.test.js`, ADR-001 font/icon licences

## Objective
Give the app the same SCSS foundation, tokens, self-hosted fonts and icons as the admin app, with the design-sync test and the static design build, so styling rules are enforceable from the first screen.

## Scope / Non-scope
- In: copy and trim the foundation; keep token names stable; define this app's visual identity only through token values (a "System" accent distinguishing it from admin is a token change, recorded in the ledger); `design:build` and `design:watch` scripts; the compiled static CSS location; the design-sync and reduced-motion tests; update `.rules/design/README.md` status line; `src/main.jsx` imports `styles/style.scss` once.
- Out: widgets (SYS-009), static HTML pages for every screen (not planned; a component reference page may come later).

## Acceptance criteria
- `npm run build` has no Sass errors or deprecation warnings; `npm run design:build` writes the static CSS and fonts.
- `tests/styles/design-sync.test.js` and `reduced-motion.test.js` pass; changing one file in `src/styles/` without its twin fails the sync test.
- No file outside `src/styles/` imports a stylesheet except `main.jsx`; `grep -rn "style={{" src` is empty or token-only.
- Fonts and icons load from the build output; no network request leaves the origin (checked in SYS-005's e2e smoke test).
- Ledger lists every copied file with divergences (store-specific component styles removed).

## Implementation steps
1. Copy the foundation; delete admin-only component styles that no planned screen needs; keep the base set (shell, card, button, field, badge, alert, data-table, pagination, timeline, dialog/drawer styles).
2. Create `.rules/design/output/scss/` twins; wire scripts and tests.
3. Run `npm run build`, `npm run design:build`, the two style tests.
4. Update `RULES.md` §6 if file ownership changed; record in the ledger.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. The design plans under `.rules/design/` are copies of the admin's earlier plans (status "plans only"); the admin's design README has a newer status and a plan 04 (theme), which this task may mirror by reference rather than copying.
- 2026-12-03 (build run 2): copied the foundation, design twin, scripts and the two style tests (ledger rows). Added `sass` 1.106.1 (the admin's pin; required by the brief). Found that the admin design twin's `styles.scss` uses `@use "variable"` against a file named `variables.scss`, so its `design:build` fails; fixed here with `@use "variables"` (the sync test normalizes it). Compiled static CSS is gitignored (generated). Visual identity unchanged: ASSUMPTION (needs user confirmation).
- Gates: `npm run build` pass (CSS 30.5 kB, fonts bundled, no Sass warnings); `npm run design:build` pass (css + fonts written); `npx vitest run tests/styles --maxWorkers=2` 10/10 pass; negative check: appending a line to the twin `layout.scss` failed the sync test (then reverted, re-passed); `npm run lint` pass; `grep 'style={{' src` empty. The "no network request leaves the origin" check is for SYS-005's e2e smoke test. Full suite: not run (scoped per testing plan).
- 2026-12-03 (orchestrator): PASSED on host full gate at 7cd023f (orchestrator, 2026-12-03): npm ci, lint, vitest 97 passed / 1 skipped, build (initial JS 69.6 kB gzip), Playwright smoke 2/2. Log `logs/host-gate-system-full-7cd023f.log`.
