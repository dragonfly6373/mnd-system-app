# SYS-017: Add the service health chip to the shell footer

- **Status:** Completed (2026-12-04, autopilot run 5) for the stubbed scope; the live `/api/health` route is a host check
- **Priority:** P2
- **Plan:** [Platform operations](../../plans/03-platform-operations.md)
- **Specification:** SAD §9; contract inventory R6/R7 and the `/health` shape row (SYS-006 decision: a footer chip, not a page)
- **Depends on:** SYS-009, SYS-006
- **Gates:** none
- **Copies from the admin app:** none (an own option added to the copied HTTP client, recorded in the shared-code ledger)

## Objective
Operators see at a glance whether the backend answers, in the footer of every signed-in page.

## Scope / Non-scope
- In: a plain-text read of `GET /health` (`text: true` client option, no bearer token); `ServiceStatusChip` in the footer `StatusSlot`; three states in words ("Checking the service…", "Service reachable", "Service not responding"); one read per mount and on window focus, no polling.
- Out: readiness or database signals (`/health/readiness`, a possible follow-up), IAM health, component detail (none exists), a `/health` page.

## Acceptance criteria
- `ok` shows "Service reachable"; `503`, a lost connection or any other body shows "Service not responding"; the state is text, not colour only.
- The read carries no `Authorization` header and is made once per mount.
- The page stays usable and axe clean in the failing state at desktop and phone width.

## Implementation steps
1. Add the `text` option to the HTTP client with tests; the health API, hook and chip; wire into `StatusSlot`.
2. Test helpers: `GET /health` is answered by default for signed-in renders and excluded from `calls` (kept in `allCalls`) so screen specs list only their own calls.
3. Tests and e2e.

## Ledger
- 2026-12-04 (run 5): brief written, activated and built (autopilot). Files: `src/common/api/http-client.js` (`text` option), `src/features/system/{api/health-api.js,hooks/useServiceHealth.js,components/ServiceStatusChip.jsx}`, `src/app/layouts/StatusSlot.jsx`; tests `http-client.test.js` (2 new), `src/app/layouts/StatusSlot.test.jsx`; e2e `status.spec.js` and a chip check in `shell.spec.js`. Test helpers `text()` (Vitest and e2e), default `GET /health` answer, `allCalls`.
- ASSUMPTION (needs user confirmation): the gateway exposes the public `GET /api/health` to the browser (the inventory lists the route as public on the backends, not the gateway rule). If it does not, the chip shows "Service not responding" for everyone; the host run decides. `src/features/system/api/health-api.js`.
- ASSUMPTION (needs user confirmation): the chip reflects liveness only and its wording says "reachable", not "healthy". `src/features/system/components/ServiceStatusChip.jsx`.
- Gates: `npm run lint` pass; vitest `src/app src/features/system src/common/api src/common/testing tests/architecture tests/app.smoke.test.jsx tests/e2e-support` 17 files / 130 tests pass; `npm run build` pass (dev-adapter check clean); Playwright `--list` for `status`, `shell`, `home`, `sign-in`, `ui-defaults` specs: 24 tests in 5 files. Playwright run: host gate. Full suite: not run (scoped per testing plan); this task does not close an epic (E4 still has SYS-018 and SYS-019 blocked by SR-03 and SR-08), so `npm run check` was not run.

- Host evidence (run 6, orchestrator): gate at `47f42fc`: lint clean, vitest 44 files 307 passed / 1 skipped, build OK, Playwright 24/26; the 2 failures were `ui-defaults.spec.js:16` (desktop+mobile), `getByLabel('Zone', { exact: true })` matched nothing because the accessible name is "Zone (required)". Fixed in `5995fd7` (`getByRole('textbox', { name: 'Zone (required)', exact: true })`); Playwright 26/26 at `5995fd7`, lint clean (logs `logs/host-gate-system-scoped-47f42fc.log`, `...-5995fd7.log`). Lesson: an exact accessible name includes the visible "(required)" suffix; check names against the rendered label.
  Result for this task: PASSED on host e2e (landmark/health fixes included).
