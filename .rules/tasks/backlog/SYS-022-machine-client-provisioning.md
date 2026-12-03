# SYS-022: Machine client provisioning and secret rotation (platform)

- **Status:** Proposed (brief written 2026-12-03, build run 2; not started)
- **Priority:** P2
- **Plan:** [Security and IAM administration](../../plans/04-security-and-iam-administration.md)
- **Specification:** SAD §2 (`/security/clients`), §11 (security and IAM administration); [ADR-002](../../adr/ADR-002-scope-split-with-admin-webapp.md) decision record; `RULES.md` §7, §9
- **Depends on:** SYS-010 (step-up and MFA states), SYS-008, SYS-009
- **Gates:** [CUTOVER] (IAM cutover and the live gateway route `/api/system/iam/**`, user decision 2026-12-03 (decision 25)); live checks [HOST]
- **Copies from the admin app:** none yet (admin TASK-036 was never built; the admin app drops it)

## Objective
Provision service, POS and Mini App clients and rotate secrets through `POST /system/iam/clients/service|pos|mini-app` and `POST …/{clientId}/secret` (user decision 2026-12-03 (Q20)).

## Scope / Non-scope
- In: one screen under `src/features/security/`, behind `Access.platform('platform.iam.clients.manage')`, route `/security/clients`; confirm dialog naming the target; step-up through `withStepUp`; server-confirmed result; stable error mapping for 403/409/404; strict stubbed e2e with axe and no sideways scroll.
- Out: building before the IAM cutover is live (until then the route stays `unavailable` behind `iamRoutesLive()`); any identity lookup (needs SR-05, typed id only); editing the admin app.

## Acceptance criteria
- Verified against the IAM controller source and docs before coding (SAD §11 row); request/response shapes recorded in the ledger.
- Denial test (missing code, no MFA), step-up test (`STEP_UP_REQUIRED`), 409 test, double-submit guard.
- The client secret is shown once in a dialog, never stored, cached, logged or put in the URL, query cache or test output; closing the dialog discards it.
- Security review note in the ledger (Plan 04 risk rule).

## Implementation steps
1. Re-verify the contract in `/mnd-iam-api/src` and `.rules/iam-api/`; write the SYSTEM-REQ only if a gap appears.
2. Build the feature, stubbed contract tests, e2e (`--list` in the sandbox).
3. Update the SAD row and RULES conventions; move the task on verified completion.

## Ledger
- 2026-12-03 (build run 2): brief written from ADR-002 = B sub-question 3 (user decision 2026-12-03 (ADR-002)): admin TASK-036 moved here, the admin app drops it. Gated on the IAM cutover. Nothing started.
