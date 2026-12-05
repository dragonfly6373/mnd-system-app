# SYS-021: Administrative MFA reset (platform)

- **Status:** Completed (2026-12-05, build run 15; stubbed; live checks [HOST])
- **Priority:** P2
- **Plan:** [Security and IAM administration](../../plans/04-security-and-iam-administration.md)
- **Specification:** SAD §2 (`/security/mfa-reset`), §11 (security and IAM administration); [ADR-002](../../adr/ADR-002-scope-split-with-admin-webapp.md) decision record; `RULES.md` §7, §9
- **Depends on:** SYS-010 (step-up and MFA states), SYS-008, SYS-009
- **Gates:** [CUTOVER] is built behind `VITE_IAM_ROUTES_LIVE` (default off: the route stays `unavailable`); live checks [HOST]
- **Copies from the admin app:** none (admin TASK-035 was never built; patterns reused from SYS-022 and SYS-019)

## Objective
Let a security administrator remove another person's MFA factors via `POST /system/iam/identities/{identityId}/mfa-reset` (204), fallback for lost devices (user decision 2026-12-03 (Q18)).

## Scope / Non-scope
- In: one screen under `src/features/security/`, behind `Access.platform('platform.iam.mfa.reset')`, route `/security/mfa-reset`; confirm dialog naming the target; step-up through `withStepUp`; server-confirmed result; stable error mapping for 403/409/404; strict stubbed e2e with axe and no sideways scroll.
- Out: building before the IAM cutover is live (until then the route stays `unavailable` behind `iamRoutesLive()`); any identity lookup (needs SR-05, typed id only); editing the admin app.

## Acceptance criteria
- Verified against the IAM controller source and docs before coding (SAD §11 row); request/response shapes recorded in the ledger.
- Denial test (missing code, no MFA), step-up test (`STEP_UP_REQUIRED`), 409 test, double-submit guard.
- The actor cannot reset their own factors (409 surfaced as a clear message); the proof is `PLATFORM_ROLE_CHANGE` with target `mfa-reset:<id>`.
- Security review note in the ledger (Plan 04 risk rule).

## Implementation steps
1. Re-verify the contract in `/mnd-iam-api/src` and `.rules/iam-api/`; write the SYSTEM-REQ only if a gap appears.
2. Build the feature, stubbed contract tests, e2e (`--list` in the sandbox).
3. Update the SAD row and RULES conventions; move the task on verified completion.

## Ledger
- 2026-12-03 (build run 2): brief written from ADR-002 = B sub-question 3 (user decision 2026-12-03 (ADR-002)): admin TASK-035 moved here, the admin app drops it. Gated on the IAM cutover. Nothing started.

- 2026-12-04 (run 6): decision side unblocked: user decision 2026-12-04 (D2) (the gateway routes `/api/auth/step-up/**` to IAM at the cutover; C-1 resolved, step-up proofs are minted by IAM, no client change). Still gated on the cutover itself.
- 2026-12-05 (run 15): BUILT under autopilot (stage B, same switch and step-up rules as SYS-022). Contract verified in `/mnd-iam-api/src/main/java/com/mnd/iam/domain/mfa/api/MfaResetController.java` and `service/MfaResetContract.java`: `POST /system/iam/identities/{identityId}/mfa-reset` 204 no body; permission `platform.iam.mfa.reset`; proof `PLATFORM_ROLE_CHANGE`, target `mfa-reset:<identityId>`, header `X-Step-Up-Token`; 403 missing permission or `STEP_UP_REQUIRED`; 409 target is the actor (use self-service) or has no enabled factor (proof then not consumed). The reset removes the factor and recovery codes, revokes every token, session and trusted device of the person.
- Built: `src/features/security/` `api/mfa-reset-api.js`, `utils/mfa-reset.js`, `hooks/useMfaReset.js`, `components/MfaResetProblem.jsx`, `pages/MfaResetPage.jsx`; route `/security/mfa-reset` registered in `router.jsx`. Typed identity id (no lookup: SR-05); confirm dialog names the id; ref guard against a double click; server-confirmed result (toast after 204). The identity id to type is the IAM identity id (`sub`, the `authIdentityId` of `/me`), not an e-mail, until SR-05 (identity lookup) is answered: confirmed by user decision 2026-12-05 (batch), item 10; the screen says so in its help text.
- Security review note: no secret is handled; the proof is bound to the one target and single use; a cancelled verification changes nothing; the confirmation states that sessions end and the act cannot be undone; self-reset is refused by IAM (409 text points to the sign-in page self-service).
- Verification (scoped): lint clean; `npx vitest run src/features/security src/app/pages src/app/routes --maxWorkers=2` 15 files, 133 passed; `e2e/oidc-mfa-reset.spec.js` listed only (oidc-desktop/oidc-mobile); NOT run (host). Full suite: not run (scoped per testing plan). `router.test.jsx`: the "planned" cases were dropped (no planned IAM screen is left).
