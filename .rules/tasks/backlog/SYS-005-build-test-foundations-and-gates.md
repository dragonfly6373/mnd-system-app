# SYS-005: Build test foundations and the check gate

- **Status:** Proposed (not started)
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** `RULES.md` §8 "Done checklist", §9 "Tests"; SAD §17
- **Depends on:** SYS-002, SYS-004
- **Gates:** none (the live-stack project is a later task, SYS-032)
- **Copies from the admin app:** `src/common/testing/a11y.js` (+ test), `playwright.config.js`, `e2e/support/backend.js` (strict stubbed backend), the `renderApp` skeleton from `src/app/testing/render-app.jsx` (without store data), `tests/` runner config

## Objective
Set up the test infrastructure with the strict-stub rule ("a call without an answer fails the test"), the accessibility helpers and one command that runs the CI-like gates.

## Scope / Non-scope
- In: Vitest + Testing Library setup, `axeViolations()` helper, Playwright config (desktop and phone projects, own port, `testIgnore: live/**`), `e2e/support/backend.js` with `backend.on('METHOD /path', ok(...))`, `ok`, `fail`, `paged`, `meResponse`, `noSidewaysScroll`, `openNav` (placeholder until the shell exists), a platform permission list fixture holding the 23 IAM codes with a test that compares it with the list recorded in SAD/IAM source (SYS-006), `npm run check` (lint → test → build), a bundle-size report script for the SAD §17 budget (report only), a smoke e2e test of the placeholder app (also asserts no request leaves `/api` or the origin).
- Out: feature tests; the live-stack project.

## Acceptance criteria
- `npm run check` exits non-zero when lint, a unit test or the build fails, and runs in one command; `npm run test:e2e` runs the smoke spec at both viewport sizes after `npx playwright install chromium` (installing the browser is a user/host step; record whether it was run).
- An unstubbed `/api` call in an e2e test fails the test with the offending method and path.
- `axeViolations(page)` returns `[]` on the placeholder page.
- Playwright stubbed config keeps traces off for any spec that types credentials (none yet); live config will keep traces off (documented).
- `RULES.md` §9 "Tests" updated with the real helper names.

## Implementation steps
1. Copy the helpers; strip store/seed data; add the permission-code fixture.
2. Write the smoke spec and a strict-stub negative test (a spec that is expected to fail is verified through a Vitest test of the stub matcher instead of a failing e2e).
3. Add `check` and report scripts; run them; record results and any host-only step in the ledger.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. Resource note: Playwright browsers are large; the executor must check disk/memory before installing and prefer running only the touched specs.
