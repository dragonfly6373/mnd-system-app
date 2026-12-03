# SYS-008: Implement the access model and route table

- **Status:** Proposed (not started)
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
