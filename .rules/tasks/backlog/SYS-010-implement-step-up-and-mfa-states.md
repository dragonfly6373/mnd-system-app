# SYS-010: Implement step-up and MFA states

- **Status:** Proposed (not started)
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
