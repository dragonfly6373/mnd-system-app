# SYS-007: Implement OIDC sign-in and session

- **Status:** Proposed (not started). Stubbed scope is ready after SYS-004/005/006; the live part is gated.
- **Priority:** P0
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** SAD §3, §13 journey 1; [ADR-001](../../adr/ADR-001-system-webapp-architecture.md) D3, D4; `RULES.md` §9
- **Depends on:** SYS-004, SYS-005, SYS-006
- **Gates:** live sign-in needs **[AUD]** (token-audience answer), **[SR-01]** (IAM client registration) and **[HOST]**; the stubbed scope has none
- **Copies from the admin app:** `src/features/iam/` (`api/auth-api.js`, `current-identity-api.js`, `id-token-sources.js`, `utils/session-store.js`, `device-token-store.js`, `return-path.js`, `auth-errors.js`, `components/SessionProvider.jsx`, `AuthPanel.jsx`, `AuthFailure.jsx`, `CodeField.jsx`, `pages/SignInPage.jsx`, `MfaPage.jsx`, `DeviceVerificationPage.jsx`), admin TASK-004 and TASK-020 records for the reasoning

## Objective
An operator can start sign-in, pass the MFA and new-device steps, and land with a session whose identity and platform grants come from `GET /iam/me`; the token lives only in memory; sessions expire and sign out cleanly.

## Scope / Non-scope
- In: OIDC authorization code + PKCE through `oidc-client-ts` against the configured issuer, `/auth/callback`, token exchange as admin TASK-004 does today (verified in SYS-006), session store (in memory, no persistence), `GET /iam/me` loading (identity, grants, MFA state), MFA and device challenge pages with the challenge token in an explicit `Authorization` header, return-path handling, sign-out, expiry handling, the dev-only "paste an ID token" adapter for stubbed work (disabled in production builds, as in admin), `readOidcConfig` wiring.
- Not copied: the current-store loading and store-kind logic (this app has no store context).
- Out: route table and guards (SYS-008), step-up (SYS-010).
- First step of the live part: write `SYSTEM-REQ-<date>-register-system-webapp-client.md` to `/contracts/iam-requests/` (client id, exact redirect URIs `https://<origin>/auth/callback`, post-logout URI, scopes `openid profile email`, token-audience question per ADR-001 D4) and record the filename in the ledger.

## Acceptance criteria
- Stubbed: a Vitest app test and a Playwright spec drive sign-in → MFA → home (placeholder) and sign-in → device verification → home; a rejected code shows the identity-step error; an expired session returns to sign-in with the return path.
- Tokens are never written to `localStorage`/`sessionStorage`/cookies/URLs/logs (a test spies on `Storage`); a page reload starts signed out.
- `GET /iam/me` failure shows `ErrorState` with the request reference; a person with an empty platform grant list is a valid session (the shell handles it in SYS-008/010).
- The dev ID-token adapter is absent from the production build (build-time check).
- Live: the same flow against the dev stack passes with the system client; recorded as host evidence or `[HOST] not run` in the ledger.

## Implementation steps
1. Read SYS-006's inventory and admin TASK-004/020; copy and strip store parts; record provenance.
2. Implement the session store, provider and pages; wire config.
3. Write tests (stubbed) first; run the done checklist.
4. Write the IAM request (live part) when the user confirms the live check is wanted; stop at the gate.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. IAM client onboarding runbook lists the system web app's OIDC settings as "unknown" (`iam-api/docs/E07-T04_CLIENT_ONBOARDING.md` §2). store-api accepts one audience (IAM note 2026-12-04, run 15).
