# SYS-007: Implement OIDC sign-in and session

- **Status:** Completed (2026-12-03) for the stubbed scope; live sign-in is host-only and gated on SR-01 (see ledger)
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
- 2026-12-03 (build run 3, autopilot: activated and completed, stubbed scope): built `features/iam` (session store, token source, `/iam/me` hook, `SignInPage`), `src/app` composition (`services.js`, `AppProviders`, `AuthGate`, `HomePlaceholder`), widgets Alert/Button/Icon/Field. Ledger rows added (admin commit `9aa06a1`).
- **Design change against the brief (SYS-006 finding):** the OIDC flow runs the MFA and new-device steps on the issuer's pages (IAM ADR-004), and the app uses the issuer's access token as the bearer. So the admin's `/auth/login`, MFA page, device page, device-token store and invite handling were NOT copied, and the brief's "MFA and device challenge pages" and "sign-in → MFA → home" specs do not apply. ASSUMPTION (needs user confirmation): this reading of ADR-001 D3/D4 (`src/features/iam/api/token-sources.js` line 1-12).
- (SUPERSEDED 2026-12-04 by D1, see below) ASSUMPTION: no token refresh. IAM access tokens last 10 minutes (IAM onboarding §1), so the session ends at expiry and the person is sent to the issuer again. Rotating refresh in memory is a backlog candidate (SR-01 question 1). `src/features/iam/utils/session-store.js` (expiry timer).
- ASSUMPTION (needs user confirmation): sign-out is client-side only (issuer logout needs the post-logout URI and id_token hint, SR-01 question 3). Copy says the identity provider session may still be active (`utils/sign-in-copy.js`).
- Dev adapter: the "paste an ID token" form became "paste an access token", reachable only via `import.meta.env.DEV`; `npm run build` runs `scripts/check-dist-dev-adapter.mjs` (postbuild) which fails when the marker strings are in `dist/`. Script proven against a planted marker; the real build passes.
- Error state: `ErrorState` does not exist yet (SYS-009); the `/iam/me` failure shows an `Alert` with the request reference and a retry button (`src/app/HomePlaceholder.jsx`), to be replaced by `ErrorState`.
- SYSTEM-REQ written: `/contracts/iam-requests/SYSTEM-REQ-2026-12-03-register-system-webapp-client.md` (SR-01: client registration, redirect `/auth/callback`, scopes, refresh/logout/`/iam/me`/step-up-owner questions). Not copied into this repo.
- Gates: `npm run lint` pass. Vitest `src/features/iam src/app src/common/components tests/app.smoke.test.jsx --maxWorkers=2`: all pass (session store 15, token sources 4, identity api 3, return path 10, app flow 9, Icon 2, smoke 1). `npm run build` pass (initial JS 102.6 kB gzip, budget 200; css 6.8 kB), postbuild check pass. Playwright `--list`: 6 tests (sign-in x2, smoke, desktop and mobile); not run (host gate). Full suite: not run (scoped per testing plan).
- [HOST] not run: live sign-in against the dev stack with the system client (needs SR-01 done and `VITE_OIDC_*`).
- Host evidence (run 3, scoped gate at `40238a8`, log `logs/host-gate-system-scoped-40238a8.log`): npm ci OK, lint clean, vitest 254 passed / 1 skipped, build OK (dev-adapter check clean), Playwright 17/18. The one failure was `[mobile] e2e/sign-in.spec.js:6` (account popover off-screen at phone width, SYS-009 shell); fixed in `414b6ac` with a viewport guard in `signOut()`; host e2e re-run pending. Full suite: not run (scoped per testing plan).

- 2026-12-04 (run 6): user decision 2026-12-04 (D1) APPROVED: the ASSUMPTION "no token refresh" above is SUPERSEDED. Silent renewal with a rotating in-memory refresh token; recorded in ADR-001 D7 amendment and RULES §3. Built in the run-6 renewal commit.
- 2026-12-04 (run 6): D1 BUILT. `token-sources.js`: the manager's in-memory user store keeps the user only when the issuer sent a refresh token (`renewable`), `renew()` = `signinSilent()` (refresh_token grant, rotated token replaces the old one in memory), `signOut()` revokes the refresh token best effort then `removeUser()`. `session-store.js`: renewal timer at expiry minus 60 s (at most half the lifetime), one in-flight renewal, up to 3 attempts 10 s apart while the token lives, a result after sign-out is ignored (generation counter), a renewed subject must match; failure -> `expired` with failure step `renew` and the copy "Your session could not be renewed, so you were signed out. Sign in again to continue."; a reload still starts signed out. Tests: `session-store.test.js` (8 renewal cases), `token-sources.test.js` (3), `auth-errors.test.js`. No new dependency; no scope change (`offline_access` not requested, IAM issues refresh tokens to public clients without it per the SR-01 answer).
- ASSUMPTION (needs user confirmation): the decision text says sign-out "calls `/connect/logout` as before", but no issuer logout redirect was ever built (sign-out has been client-side, ASSUMPTION above). Run 6 keeps it client-side and adds refresh-token revocation (best effort, `/connect/revoke`). The `/connect/logout` redirect with `id_token_hint` (SR-01 answer: works) needs the ID token kept in memory and a registered post-logout redirect URI; proposed as backlog task, not built.
- Not verified live: IAM rotation/reuse detection for `system-web`, the CORS of `/connect/revoke` and the token endpoint from the app origin (HOST).

- Host evidence (run 6, orchestrator): gate at `47f42fc`: lint clean, vitest 44 files 307 passed / 1 skipped, build OK, Playwright 24/26; the 2 failures were `ui-defaults.spec.js:16` (desktop+mobile), `getByLabel('Zone', { exact: true })` matched nothing because the accessible name is "Zone (required)". Fixed in `5995fd7` (`getByRole('textbox', { name: 'Zone (required)', exact: true })`); Playwright 26/26 at `5995fd7`, lint clean (logs `logs/host-gate-system-scoped-47f42fc.log`, `...-5995fd7.log`). Lesson: an exact accessible name includes the visible "(required)" suffix; check names against the rendered label.
  Result for this task: D1 silent renewal now PASSED on host e2e.
- Host evidence (run 7, orchestrator): gate at `61318d7` (log `logs/host-gate-system-scoped-61318d7.log`): lint clean, vitest 47 files 322 passed / 1 skipped, build OK, Playwright 28/28 (includes `shell.spec.js`, `publishable-keys.spec.js`; desktop + mobile). `main` = `sandbox/main` = `61318d7`.
