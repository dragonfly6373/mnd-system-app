# Shared code ledger (ADR-001 D6: copy with provenance)

Every file copied from `/mnd-admin-webapp` gets one row. Fixes found here are reported to the user for the admin app; this repo never edits the sibling. Revisit a shared package at the end of Plan 02 (user decision 2026-12-03 (shared code)).

| This repo path | Admin source path | Admin commit | Adapted (what and why) | Task |
| --- | --- | --- | --- | --- |
| `jsconfig.json` | `jsconfig.json` | `9aa06a1` (copied from the admin worktree; run 2 data confirmed by the orchestrator) | none (aliases `@app`, `@common`, `@features` kept) | SYS-001 |
| `vite.config.js` | `vite.config.js` | `9aa06a1` | removed the admin-only CORS request reference in a comment; vitest `include` also matches `tests/**/*.test.jsx` | SYS-001 |
| `eslint.config.js` | `eslint.config.js` | `9aa06a1` | base only: recommended, react-hooks, UI-framework import ban; boundaries plugin, resolver and transport-module rule left for SYS-002/SYS-004 | SYS-001 |
| `.gitignore` | `.gitignore` | `9aa06a1` | dropped the admin live-suite state entry | SYS-001 |
| `.env.example` | `.env.example` | `9aa06a1` | kept `VITE_API_BASE_URL` and `API_PROXY_TARGET`; dropped OIDC and IAM-switch entries (they arrive with SYS-007/SYS-008) | SYS-001 |
| `playwright.config.js` | `playwright.config.js` | `9aa06a1` | port 5299, traces off, no OIDC/IAM env, no live project | SYS-001 |
| `package.json` pins | `package.json` | `9aa06a1` | exact pins for the subset needed now; `react`/`react-dom` 19.3.1 and `vite` 6.4.5 are the admin's installed versions (its ranges are `^19.1.0`, `^6.3.5`) | SYS-001 |
| `package-lock.json` | `package-lock.json` | `9aa06a1` | seed only: `npm install` pruned it to this app's tree (a fresh resolve crashed npm 10.9.9 arborist with "edgesOut" on the peer set) | SYS-001 |
| `index.html` | `index.html` | `9aa06a1` | title `MND System` | SYS-001 |
| `eslint.config.js` (boundaries block) | `eslint.config.js` | `9aa06a1` | none beyond the SYS-001 base; message text trimmed (no plan link) | SYS-002 |
| `tests/architecture/boundaries.test.js`, `tests/architecture/fixture/**` | same paths | `9aa06a1` | fixture features renamed `catalog`→`iam`, `oms`→`system`; added a `tailwindcss` violation and a message assertion | SYS-002 |
| `src/styles/**` (`variable`, `layout`, `style`, `fonts`, `icons`, `fonts/`, `vendor/mdi-icons.scss`) | `src/styles/**` | `9aa06a1` | none: copied whole, token values and class names unchanged. No component styles were trimmed (all are generic widget styles that SYS-009 needs; a few comments mention a store switcher and product image placeholders, harmless). A distinct "System" accent was NOT introduced: it is a design choice, ASSUMPTION (needs user confirmation) that the admin theme is kept for now | SYS-003 |
| `.rules/design/output/scss/**` | `.rules/design/output/scss/**` | `9aa06a1` | `styles.scss` line 1 uses `@use "variables"` (the admin twin says `"variable"`, which does not resolve, so the admin's `design:build` fails; the sync test normalizes both). Reported for the admin app, not edited there | SYS-003 |
| `tests/styles/design-sync.test.js`, `tests/styles/reduced-motion.test.js` | same paths | `9aa06a1` | none (task reference comment kept) | SYS-003 |
| `package.json` scripts `design:build`, `design:watch`, `design:fonts`; `sass` 1.106.1 | `package.json` | `9aa06a1` | none | SYS-003 |
| `src/common/api/{http-client.js,api-error.js,ApiClientProvider.jsx,http-client.test.js}` | `src/common/api/` | `9aa06a1` | none (the comment citing an admin request file in `api-error.js` is historical); `ui-preferences-api.js` NOT copied (UI defaults are SYS-016) | SYS-004 |
| `src/common/query/{query-client,query-keys}.js`, `query-client.test.js`, `query-conventions.test.jsx` | `src/common/query/` | `9aa06a1` | none | SYS-004 |
| `src/common/config/env.js`, `env.test.js` | `src/common/config/` | `9aa06a1` | comments re-pointed (OIDC client is this app's own, ADR-001 D4 = X2; IAM switch serves SYS-021/022); test fixtures renamed from `mnd-admin` | SYS-004 |
| `src/common/utils/{form-errors,date-range,format}.js` + tests | `src/common/utils/` | `9aa06a1` | none; `money.js` and `save-file.js` NOT copied (no planned screen needs them yet) | SYS-004 |
| `package.json` dependency `@tanstack/react-query` 5.107.1 | `package.json` | `9aa06a1` | none | SYS-004 |
| `src/common/testing/a11y.js`, `a11y.test.js` | `src/common/testing/` | `9aa06a1` | comment re-pointed (no storefront theme doc); `axe-core` 4.14.0 added (admin pin) | SYS-005 |
| `e2e/support/backend.js` | `e2e/support/backend.js` | `9aa06a1` | strict fake backend kept; store data, store summaries, dev ID-token `signIn` and saved-view helper removed; `meResponse` has no stores and defaults to the 23 platform codes; matcher extracted to `e2e/support/stub-router.js` (unit-testable); added a foreign-origin request tracker | SYS-005 |
| `src/common/testing/stub-backend.js` (+ test) | `src/app/testing/render-app.jsx` (`json`, `ok`, `fail`, `paged`, `meResponse`) | `9aa06a1` | only the response helpers were taken; `renderApp` itself was NOT copied (no app, router or providers exist yet; SYS-008/SYS-009 add it); new strict `createStubBackend` | SYS-005 |
| `playwright.config.js` | `playwright.config.js` | `9aa06a1` | see SYS-001 row; no change in this task | SYS-005 |
