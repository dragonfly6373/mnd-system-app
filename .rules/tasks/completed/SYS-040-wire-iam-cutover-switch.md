# SYS-040: Wire the IAM cutover switch into the route table

- **Status:** approved (autopilot); Completed 2026-12-04 (run 8)
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** user decision 2026-12-04 (D5), `input/SYSTEM-DECISION-2026-12-04-iam-me-flag-signout.md`; RULES §7 "Gateway switch"
- **Depends on:** SYS-008
- **Gates:** none
- **Copies from the admin app:** none

## Objective
`iamRoutesLive()` was never called; `route-table.js` hard-coded `CUTOVER(...)` for the IAM-only routes. Make `VITE_IAM_ROUTES_LIVE` drive them.

## Scope / Non-scope
- In: `unavailable: iamRoutesLive() ? null : CUTOVER(...)` for `/security/mfa-reset` and `/security/clients` through one helper (`iamOnly`); tests for both states (route table, navigation, router); a safe "planned" state for a reachable route without a screen.
- Out: the SYS-021/SYS-022 screens; the `/iam/me` path switch (SYS-041).

## Acceptance criteria
- Flag off: both routes `unavailable` with the cutover reason, not in navigation. Flag on: available, listed in navigation, and (no screen yet) the page shows "Not available yet" with "This screen is planned and not built yet.", no request besides `GET /iam/me`, no axe violation.
- Docs describing the flag match.

## Implementation steps
1. `buildProtectedRoutes(live)` + `protectedRoutes = buildProtectedRoutes(iamRoutesLive())`; `navigationFor(evaluate, layout, routes)`; `buildRoutes(routeList)`; `renderApp({ iamLive })` test option.
2. Tests in `route-table.test.js` and `router.test.jsx`.

## Ledger
- 2026-12-04 (run 8): built as above. The flag is build-time (`import.meta.env`), accepted by D5. Docs checked: RULES §7 "Gateway switch", Plan 02 line 16, plans README gate `[CUTOVER]`, SYS-021/SYS-022 briefs all say "behind `iamRoutesLive()`" / `VITE_IAM_ROUTES_LIVE`, default off: they match, no wording change. `.env.example` already lists `VITE_IAM_ROUTES_LIVE`.
- Gates: `npm run lint` pass; `npx vitest run src/app --maxWorkers=2` 8 files / 78 tests pass (new: 4 route-table cases, 3 router cases); `npm run build` pass. Full suite: not run (scoped per testing plan). No Playwright spec changed.
- 2026-12-04 (run 8 host gate, orchestrator): VERIFIED at `bcd43c6` (log `logs/host-gate-system-full-bcd43c6.log`): lint clean, vitest 48 files 356 passed / 1 skipped, build OK, Playwright 30/30 (incl. `oidc-desktop` + `oidc-mobile`). Merged: `main` = `sandbox/main` = `bcd43c6`.
