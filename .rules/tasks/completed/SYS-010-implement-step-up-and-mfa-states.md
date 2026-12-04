# SYS-010: Implement step-up and MFA states

- **Status:** Completed (2026-12-04, autopilot run 4) for the stubbed scope; live use waits for open point C-1 (proof owner after the cutover) and SR-02 (enrollment link)
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** SAD §3, §13 journeys 2 and 3, §16; `RULES.md` §9 "Step-up"; ADR-029 (backend)
- **Depends on:** SYS-007, SYS-009
- **Gates:** **[SR-02]** only for the enrollment link target; the step-up proof routes are confirmed in SYS-006
- **Copies from the admin app:** `src/features/iam/components/StepUpDialog.jsx`, `StepUpProvider.jsx`, `hooks/step-up-context.js`, `StepUpCancelledError`, `CodeField.jsx`, the one-time-secret dialog pattern from the survey token dialog (`TokenDialog`) if reusable

## Objective
Every guarded mutation can run through a reusable step-up flow, and a person without MFA understands why the platform is empty and what to do.

## Scope / Non-scope
- In: `useStepUp().withStepUp(fn, { action, targetRef })` (retry once with `X-Step-Up-Token` after `403 STEP_UP_REQUIRED`), the dialog (phone code or TOTP, code field never stored beyond submit, rate-limit copy: 2 per 5 minutes and 5 per day per phone), cancel handling, `isStepUpRequired`, the `/enroll-mfa` state with the enrollment link (target per SR-02; until answered, text-only guidance and no link), the shared one-time-secret dialog (copy, "I stored it" confirmation, never cached), the optional own trusted-devices list (`/auth/devices`), a test-only demo mutation to exercise the flow (not shipped).
- Out: domain mutations (their tasks use the flow).

## Acceptance criteria
- Stubbed: a mutation answered first with `403 STEP_UP_REQUIRED`, then step-up challenge (`POST /auth/step-up`), completion (`POST /auth/step-up/completion`) and the retried mutation with `X-Step-Up-Token`; the TOTP variant (`POST /auth/step-up/totp`); cancel leaves the form editable and rejects with `StepUpCancelledError`; a second `STEP_UP_REQUIRED` after the retry is shown as an error, not looped.
- The proof and the code are not stored (a test inspects query cache, `Storage` and the DOM after close).
- One-time secret dialog: closing requires the explicit confirmation; the value is absent from the DOM after close and from any cache.
- A person with an empty grant list sees `/enroll-mfa` with accurate copy; axe clean at both viewports.

## Implementation steps
1. Copy and adapt; confirm the proof route paths and action values in the SYS-006 inventory; do not invent a new `StepUpAction`.
2. Tests first (Vitest + Playwright); run the done checklist; update RULES §9.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. IAM `StepUpAction` values today: `ACCOUNT_PHONE_CHANGE`, `STORE_SETTINGS_CHANGE`, `PAYMENT_METHOD_CHANGE`, `PLATFORM_ROLE_CHANGE`, `PAYMENT_REFUND`, `IDENTITY_LINK`; platform actions in this app use `PLATFORM_ROLE_CHANGE` with a target shape per route (SAD §1). A different action is a SYSTEM-REQ to IAM.
- 2026-12-04 (run 4): built. `api/step-up-api.js` (R2 to R4, `StepUpAction` with the six IAM values, `STEP_UP_HEADER`), `StepUpProvider` (wired in `AppProviders`), `StepUpDialog`, `CodeField`, `step-up-context.js` (`useStepUp`, `StepUpCancelledError`), step-up wording in `auth-errors.js` (429 names the 2 per 5 minutes and 5 per day limits), shared `OneTimeSecretDialog` in `common/components/ui` (no Escape/backdrop close, confirmation checkbox, parent clears the value). Exports added to the iam index. `/enroll-mfa` already existed (SYS-008/009) with text-only guidance; SR-02 filed: `/contracts/iam-requests/SYSTEM-REQ-2026-12-04-operator-mfa-enrollment-target.md`.
- Tests: `step-up.test.jsx` (7: unguarded call, TOTP retry with the header, phone path wrong code, 429 copy, cancel, second STEP_UP_REQUIRED not looped, other failure; query/mutation cache, Storage and DOM hold no code or proof after close) and `OneTimeSecretDialog.test.jsx`. The demo mutation is a test-only component, not shipped.
- NOT built: own trusted-devices list (`/auth/devices`; the device view fields are unverified in the inventory, the brief marks it optional) -> backlog proposal. No axe or Playwright check for the dialog (needs a host run; `--list` unchanged).
- ASSUMPTION (needs user confirmation): the step-up proof routes are called on `/api/auth/step-up*`, as in admin; after the cutover IAM may need to mint the proof (open point C-1, answered "OPEN, needs user decision" in `SYSTEM-REQ-2026-12-03-register-system-webapp-client.ANSWER.md` item 4). Until the gateway rule is decided, SYS-010 and SYS-021 cannot go live.
- Gates: `npm run lint` pass; vitest `src/features/iam src/app src/common/components tests/app.smoke.test.jsx tests/architecture` 186 pass; `npm run build` pass. This task closes epic E2 (Plan 02), so `npm run check` ran once: lint, vitest 36 files / 263 tests, build, dev-adapter check all pass. Playwright: not run here (host gate).
- 2026-12-04 (run 5, host evidence): orchestrator verified and merged run 4. `main` was rewritten outside the sandbox (same trees, new ids); this task now sits in `ef3d8c1` (popover fix) and `a84d419`. Host FULL gate at `a84d419` (log `logs/host-gate-system-full-a84d419.log`): npm ci OK, lint clean, vitest 36 files 262 passed / 1 skipped, build OK (dev-adapter check clean), Playwright 18/18 including `[mobile] sign-in.spec.js:6` (popover fix confirmed on host). Old ids in earlier ledger lines no longer exist; use `git log`.

- 2026-12-04 (run 6): C-1 RESOLVED by user decision 2026-12-04 (D2): at the IAM cutover the gateway routes `/api/auth/step-up/**` to mnd-iam-api; the ASSUMPTION about `/api/auth/step-up*` is CONFIRMED (no client change). Live use still waits for the cutover itself. SR-02 ANSWERED by IAM (no issuer enrollment page; JSON routes `/api/auth/mfa/**` after a gateway rule); target choice OPEN with the user (IAM recommends this app builds the screen); the text-only guidance stays ("sign out, then sign in; you will be asked for your authenticator code").

- 2026-12-04 (run 12): SR-02 RESOLVED by user decision 2026-12-04 (I1), option 3: this app builds the operator MFA setup screen on IAM's JSON routes (SYS-045); the gateway routes `/api/auth/mfa/**` to mnd-iam-api (host-side rule, like step-up). Intake: `.rules/input/SYSTEM-DECISION-2026-12-04-i1-mfa-enrollment-screen.md` (original moved to `/contracts/system-notes/processed/`). The text-only enrollment guidance remains when `iamRoutesLive()` is off.
