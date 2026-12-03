# SYS-008: Implement the access model and route table

- **Status:** Completed (2026-12-03)
- **Priority:** P0
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** `RULES.md` §8 "Routes"; ADR-001 D5; SAD §2
- **Depends on:** SYS-004, SYS-007
- **Gates:** none
- **Copies from the admin app:** `src/features/iam/utils/access.js` (+ test), `hooks/useAccess.js`, `components/RouteGuards.jsx` (+ test), `src/app/routes/route-table.js` and `route-table.test.js`, `router.jsx`, `breadcrumbs.js`, `pages/AccessDeniedPage.jsx`

## Objective
One route table is the single source of routes, permission rules, availability and navigation; the access model answers "may this person see this route" from backend permission codes only.

## Scope / Non-scope
- In: `Access.SESSION`, `Access.platform(...codes)` (any of), `Access.any`, `Access.all`; `useAccess()` exposing `grants.platform`; `RouteGuards` (session required, access evaluated, 403 page); route-table entries for the Plan 01–02 routes only (`/`, `/access-denied`, `/enroll-mfa`, auth routes) plus **declared but `unavailable`** entries for the SAD §2 routes, each carrying its gate or `SYSTEM-REQ` id so the shell can explain it; lazy page registration in `router.jsx`; the "empty grants" outcome routing to `/enroll-mfa`.
- Not copied: store rules (`Access.store`), `any(store, platform)` composites, store-kind navigation.
- Out: domain pages.

## Acceptance criteria
- A test iterates the route table: for every entry with an access rule, a session without the required code is denied and the page's data hooks send no request (assert with the strict stub).
- The permission-code fixture (23 IAM codes) is the only source of codes in tests; an unknown code in a rule fails a test (typo guard).
- An `unavailable` entry renders an explanation with its gate/`SYSTEM-REQ`, not a blank page and not a wired guess.
- Navigation is derived only from the table; no hard-coded links elsewhere (lint rule or test).
- A person with empty platform grants is routed to `/enroll-mfa` for every non-`SESSION` route.

## Implementation steps
1. Copy and strip; implement the rules and guards with tests first.
2. Declare routes from the SAD §2 table with the host/gate as table metadata.
3. Run the done checklist; update RULES §8 "Routes" if the shape differs.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. Under ADR-002 option B the `ADMIN`-host routes stay declared as `unavailable`/absent: the table must not wire them (ADR-002 = B, accepted 2026-12-03); the task decides the representation (omit versus declare) and records it.
- 2026-12-03 (build run 3, autopilot: activated and completed): built `Access`/`evaluateAccess`/`needsPlatformGrant`, `useAccess`, guards (`RequireSession`, `SignInRoute`, `CallbackRoute`, `RequireAccess`), `EnrollMfaPage`, `AccessDeniedPage`, the route table (`src/app/routes/route-table.js`), `router.jsx`, `breadcrumbs.js`, `UnavailablePage`, `NotFoundPage`, a stand-in `OperationalLayout` (`src/app/layouts/ShellStandIn.jsx`, replaced by SYS-009) and the `renderApp` test helper (`src/app/testing/render-app.jsx`).
- Representation decision (brief asked the task to decide): admin-hosted screens (workflows, notifications, search, chat reports, roles, local market, feedback, pricing) are **omitted** from the table, and a test fails if one appears; only this app's own planned screens are declared `unavailable` with their tracking id (`/ui-defaults`, `/events`, `/security/publishable-keys`, `/security/mfa-reset`, `/security/clients`, `/security/identities`). `/health` is a footer chip (SYS-006), not a route.
- ASSUMPTION (needs user confirmation): the empty-grants rule is "empty platform list + a rule that needs a platform code, grants known" -> `/enroll-mfa`; the page words it by `mfaEnabled` (enroll vs "no platform permissions"). `src/features/iam/components/RouteGuards.jsx` `RequireAccess`.
- ASSUMPTION (needs user confirmation): five MDI names were added to `$used` (`tune-variant`, `tray-full`, `account-key-outline`, `application-cog-outline`, `account-search-outline`); `src/styles/icons.scss` and the design twin updated, `design:build` and `tests/styles` pass.
- Navigation-only-from-the-table is a test (`route-table.test.js`: no `to=`/`href=` with an in-app path except `/`), not a lint rule.
- Gates: `npm run lint` pass; vitest `src/app src/features/iam tests/app.smoke.test.jsx tests/styles` pass (75 + 10; includes a denial test and an empty-grants test per table entry, each with the strict stub: only `GET /iam/me` is called); `npm run build` pass (postbuild check pass); Playwright `--list`: 6 tests (unchanged specs still valid: sign-in lands on the platform home); the per-route e2e needs the shell navigation (SYS-009). Full suite: not run (scoped per testing plan).
- Host evidence (run 3, scoped gate at `40238a8`, log `logs/host-gate-system-scoped-40238a8.log`): npm ci OK, lint clean, vitest 254 passed / 1 skipped, build OK (dev-adapter check clean), Playwright 17/18. The one failure was `[mobile] e2e/sign-in.spec.js:6` (account popover off-screen at phone width, SYS-009 shell); fixed in `414b6ac` with a viewport guard in `signOut()`; host e2e re-run pending. Full suite: not run (scoped per testing plan).
