# Plan 2: Identity and Application Shell

## Outcome
An operator can sign in (against stubs now, against the live IdP when the gates are cleared), the app knows their `platform.*` grants, the route table gates every page, and the shell (layout, navigation, page chrome, shared states, widgets, step-up and MFA states) is ready for domain features.

## Sequence
| Task | Brief | Depends on | Gates |
| --- | --- | --- | --- |
| SYS-007 Implement OIDC sign-in and session | [brief](../tasks/backlog/SYS-007-implement-oidc-sign-in-and-session.md) | SYS-004, SYS-005, SYS-006 | live sign-in: [AUD], [SR-01], [HOST]; stubbed: none |
| SYS-008 Implement the access model and route table | [brief](../tasks/backlog/SYS-008-implement-access-model-and-route-table.md) | SYS-004, SYS-007 | none |
| SYS-009 Build the application shell and widget baseline | [brief](../tasks/backlog/SYS-009-build-application-shell-and-widgets.md) | SYS-003, SYS-008 | none |
| SYS-010 Implement step-up and MFA states | [brief](../tasks/backlog/SYS-010-implement-step-up-and-mfa-states.md) | SYS-007, SYS-009 | [SR-02] for the enrollment link; step-up proof routes verified in SYS-006 |

## Dependencies and risks
- The token audience (ADR-001 D4) blocks only live sign-in; every acceptance criterion of SYS-007 to SYS-010 is satisfiable with stubbed backends.
- IAM-only routes are behind `iamRoutesLive()`; nothing in this plan requires them.
- Risk: copying admin's session/step-up code brings store-specific bits (current store, store kind). Strip them; this app has no store context.

## Exit criteria
- A stubbed sign-in → MFA → home flow works at desktop and phone width with axe clean.
- Every route-table entry has a denial test; a person with an empty grant list sees the "enroll MFA" state, not blank pages.
- The shell renders title, breadcrumbs and navigation from the route table only; unavailable routes show their tracking `SYSTEM-REQ`.
- The step-up dialog works against a stubbed `403 STEP_UP_REQUIRED` and a stubbed proof route.
- 2026-12-04 (run 5): epic E2 closed and verified on the host: full gate at `a84d419` (lint clean, vitest 262 passed / 1 skipped, build OK, Playwright 18/18). SR-01 answered by IAM; user items since decided 2026-12-04: D1 refresh renewal (built run 6), D2 step-up gateway routing (C-1 resolved).

- 2026-12-04 (run 12): SR-02 resolved (user decision 2026-12-04 (I1), option 3). The follow-up task SYS-045 builds the MFA setup screen over `/api/auth/mfa/**` (replaces the guidance text of `/enroll-mfa` when `iamRoutesLive()`). Other I-items (I2 to I7) concern IAM and the store only.
