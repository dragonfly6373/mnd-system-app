# SYS-011: Build the platform home (dashboard summary)

- **Status:** Completed (2026-12-04, autopilot run 5) for the stubbed scope; live read is host-only
- **Priority:** P1
- **Plan:** [Platform operations](../../plans/03-platform-operations.md)
- **Specification:** SAD §4; contract inventory R5 (`GET /system/dashboard/summary`) and the `workflows` read-or-operate correction (§3)
- **Depends on:** SYS-009
- **Gates:** none
- **Copies from the admin app:** none (new feature `src/features/system/`; widgets `Card`, `KeyValueList`, `Badge` already copied)

## Objective
The home page shows the platform status the caller may read: workflows, notifications and search, from one backend call.

## Scope / Non-scope
- In: `features/system` (api, hook, `PlatformHome`), the home page composing identity state and the summary; one card per returned section; "Updated at" and a Refresh button; refetch on focus, no polling; explanation (and no call) when the grants unlock no section; backend `403` shown as an access error.
- Out: links from the cards (the workflow, notification and search screens stay in the admin app, ADR-002 = B; sub-question 2 of decision 1: no cross-app links in v1); the `moderation` section; any write.

## Acceptance criteria
- One `GET /system/dashboard/summary` per load; sections rendered exactly as returned (omitted sections are not drawn).
- A person with no unlocking code (or without MFA) sees the explanation and no summary call is made.
- Failing values (failed runs, failed notifications, sync error) are shown in text, not by colour only.
- Stubbed e2e at desktop and phone with `noSidewaysScroll`, axe and Refresh inside the viewport.

## Implementation steps
1. API reader and code map, hook, component, wire into `HomePage`.
2. Vitest (api and home page), e2e spec and updates to the shell and sign-in specs for the new call.

## Ledger
- 2026-12-04 (run 5): brief written, activated and built (autopilot). `src/features/system/` (`api/dashboard-api.js`, `hooks/useDashboardSummary.js`, `components/PlatformHome.jsx`, `index.js`), `src/app/pages/HomePage.jsx`. Shared test fixtures `dashboardSummaryResponse` (Vitest stub backend and e2e backend); `renderApp` stubs the summary by default for signed-in tests.
- Sections are drawn only when returned; the permission gate in the UI is a hint (`hasDashboardAccess`), the backend decides. No new stylesheet and no `src/styles/` change (cards stack vertically), so no design-sync run.
- ASSUMPTION (needs user confirmation): the kept line "Signed in. Platform permissions: N." (small muted text) stays on the home as identity context; it was the placeholder content. `src/app/pages/HomePage.jsx`.
- ASSUMPTION (needs user confirmation): thresholds for the "Needs attention" (failed runs > 0, failed notifications > 0) and "Delayed" (pending > 0) badges are "any non-zero"; the backend gives no threshold. `src/features/system/components/PlatformHome.jsx`.
- Gates: `npm run lint` pass; vitest `src/features/system src/app tests/app.smoke.test.jsx src/common/testing tests/architecture tests/e2e-support` 12 files / 82 tests pass; `npm run build` pass (dev-adapter check clean); Playwright `--list` for `home.spec.js`, `shell.spec.js`, `sign-in.spec.js`: 20 tests in 3 files. Playwright run: not run here (host gate). Full suite: not run (scoped per testing plan).
- Host-only: live read of the summary against the real backend and the Playwright run.

- Host evidence (run 6, orchestrator): gate at `47f42fc`: lint clean, vitest 44 files 307 passed / 1 skipped, build OK, Playwright 24/26; the 2 failures were `ui-defaults.spec.js:16` (desktop+mobile), `getByLabel('Zone', { exact: true })` matched nothing because the accessible name is "Zone (required)". Fixed in `5995fd7` (`getByRole('textbox', { name: 'Zone (required)', exact: true })`); Playwright 26/26 at `5995fd7`, lint clean (logs `logs/host-gate-system-scoped-47f42fc.log`, `...-5995fd7.log`). Lesson: an exact accessible name includes the visible "(required)" suffix; check names against the rendered label.
  Result for this task: PASSED on host e2e.
