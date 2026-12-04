# SYS-045: Operator MFA setup screen

- **Status:** Completed (2026-12-04, autopilot run 12), stubbed scope; live use waits for the gateway rule `/api/auth/mfa/**` (host) and the IAM cutover switch
- **Priority:** P1
- **Plan:** [02 Identity and application shell](../../plans/02-identity-and-application-shell.md) (follow-up of SYS-010)
- **Specification:** SAD "Enroll MFA" row; IAM answer `/contracts/iam-requests/processed/SYSTEM-REQ-2026-12-04-operator-mfa-enrollment-target.ANSWER.md`; user decision 2026-12-04 (I1) (`input/SYSTEM-DECISION-2026-12-04-i1-mfa-enrollment-screen.md`)
- **Depends on:** SYS-010 (the `/enroll-mfa` state), SYS-040 (`iamRoutesLive()`), SYS-042 (D6 full sign-out)
- **Gates:** [HOST] the gateway rule `/api/auth/mfa/**` -> mnd-iam-api (rewrite `/auth/mfa/**`); live check with a real authenticator app
- **Copies from the admin app:** none

## Objective
Replace the text-only `EnrollMfaPage` guidance with a working setup screen when `iamRoutesLive()` is true: start enrollment, show the setup key and `otpauth://` link, confirm a six-digit code, show the recovery codes once, force a new sign-in. A separate action rotates the recovery codes of an operator who already has a factor.

## Scope / Non-scope
- In: the three IAM routes behind one path constant; TanStack mutations; the screen; classification of failures (409 already enabled, 410 expired, 401 wrong code, 429/0 attempts locked, network, 404, 5xx); copy and .txt download of the codes (client-side); the unsaved-codes leave prompt; unit tests; a Playwright spec on the OIDC dev server.
- Out: a QR image (no QR dependency exists, adding one needs the user's approval: `QrSlot` shows a note); store-api enrollment; trusted devices; showing the secret anywhere but memory.

## Acceptance criteria
- With `iamRoutesLive()` off the old guidance stays, and no `/auth/mfa` call is made. Met (test).
- Setup key grouped with a copy button, `otpauth://` link (only that scheme is linked), numeric `one-time-code` input, confirm sends exactly `{factorId, code}`; recovery codes shown once with copy, .txt download and an "I have saved them" box gating Continue; then the sign-in again step with IAM's wording and the D6 sign-out. Met (tests).
- 409 / 410 / wrong code / attempts left / lock / network / 404 / 5xx each have a tested message and next step; a wrong code is not retried and does not end the session. Met (tests).
- The key and the codes are never in a query or mutation cache, storage, or the URL, and are dropped from the page once consumed. Met (test).

## Implementation steps
Done: see the ledger.

## Ledger
- 2026-12-04 (run 12): brief written and approved under autopilot; built.
- Files: `src/features/iam/api/mfa-api.js` (`MfaPath`, one constant), `hooks/useMfaSetup.js` (secrets handed to component state inside the mutation function, stripped from the result; `gcTime: 0`, no retry), `utils/mfa-copy.js`, `utils/mfa-flow.js` (`classifyMfaError`, `groupSecret`, `safeOtpauthUri`, `recoveryCodesText`), `components/QrSlot.jsx`, `RecoveryCodesPanel.jsx`, `SignInAgainPanel.jsx`, `pages/MfaSetupPage.jsx`, `pages/EnrollMfaPage.jsx` (switch on `iamRoutesLive()`).
- Shared client change: `localUnauthorized` request option in `src/common/api/http-client.js` (+ test). IAM answers a wrong or locked code with 401 (`UnauthorizedException("MFA verification failed")`, source `TotpService`), which the client would treat as a dead session (renew, then retry the same code: a second attempt spent, five lock the factor). The three calls use the option, so a 401 is the answer to the request.
- QR: **QR display pending dependency approval.** `QrSlot` shows a note; a renderer is dropped in there once the user approves a dependency.
- Verified against IAM source (`MfaEnrollmentController`, `TotpService`, DTOs): 201 `{factorId, secret, otpauthUri, expiresAt}`; confirmation `{factorId, codes}`; errors 409 (enabled), 410 (expired), 401 (wrong, locked, or rotation without a factor), 503 (not configured). The API gives no attempts-left field today: the screen reads `attemptsRemaining`/`remainingAttempts` on an error entry if one ever appears, else says generically that five wrong codes lock the setup for 15 minutes.
- ASSUMPTION (needs user confirmation): a 401 on confirmation is shown as "wrong code" and a 429 or `attemptsRemaining: 0` as the lock; IAM sends the same 401 for a locked factor, so the lock itself is not distinguishable today (`src/features/iam/utils/mfa-flow.js`, `classifyMfaError`).
- ASSUMPTION (needs user confirmation): leaving the page with unsaved recovery codes asks first (`useUnsavedChanges`), and the codes cannot be recovered afterwards except by rotation (`src/features/iam/pages/MfaSetupPage.jsx`).
- ASSUMPTION (needs user confirmation): after a rotation no re-sign-in is asked (IAM says only enrollment needs it).
- Spec infrastructure: `e2e/oidc-mfa-enrollment.spec.js` (3 tests x desktop and mobile, `--list` only; not run, no browsers here); the stubbed issuer moved to `e2e/support/issuer-stub.js`; the OIDC dev server in `playwright.config.js` now sets `VITE_IAM_ROUTES_LIVE=true`, so `e2e/oidc-sign-out.spec.js` stubs `GET /system/iam/me` instead of `/iam/me` (the non-live path stays covered by the other server).
- Gates: `npm run lint` clean; vitest `src/features/iam src/app src/common/api src/common/components tests/architecture tests/styles` 36 files / 358 tests pass (new: `MfaSetupPage.test.jsx` 16, `mfa-api.test.js` 5, `mfa-flow.test.js`, a client test); `npm run build` OK. No `src/styles/` change (no design-sync), no admin copy (no ledger row). Full suite: not run (scoped per testing plan).
- Host-only: the gateway rule; a real authenticator app; Playwright run of the new spec and of `oidc-sign-out.spec.js`.
- Found, not changed: `OneTimeSecretDialog` calls `const notify = useNotify()` as a function, but the provider returns `{ notify, dismiss }`, so its Copy button would throw. Backlog proposal.
- 2026-12-04 (run 13, task A): the setup page was unreachable for a person without a factor: `RequireAccess` redirects an empty-grant person to `/enroll-mfa` only on routes that need a platform grant, and the home route is session-level (host gate run 12: `oidc-mfa-enrollment.spec.js` failed 6/6 at the home page). Fix: `MfaSetupCta` (`src/features/iam/components/MfaSetupCta.jsx`) on the home page when `me.mfaEnabled === false` ("Set up multi-factor authentication", link to `/enroll-mfa`, which shows the setup screen when `iamRoutesLive()` and the guidance page otherwise), and a "Multi-factor authentication setup" link in the Account menu for the same people. The spec now clicks the CTA after sign-in (no `page.goto`).
- ASSUMPTION (needs user confirmation): NO automatic redirect from home to the setup page after sign-in. Conservative: the person sees the home page with the prominent CTA and decides; an in-memory "once per session" redirect rule would add state for little gain (`src/app/pages/HomePage.jsx`, `src/features/iam/components/MfaSetupCta.jsx`).
- Tests: `HomePage.test.jsx` (+4: CTA opens the setup, flag off opens guidance, no CTA with a factor, Account menu link). Gates: lint clean; vitest `src/features/iam` + HomePage + MfaSetupPage 11 files / 119 tests pass; `playwright --list` 6 tests. No `src/styles/` change (icon `shield-check-outline` was already in `$used`).
- 2026-12-04 (run 13, task B): QR image built after user decision 2026-12-04 (Q1-QR, `input/SYSTEM-DECISION-2026-12-04-qr-library-approved.md`). `qrcode` 1.5.4 pinned exactly in `package.json` and the lockfile (recorded in RULES §3 package row and the ADR-001 stack table). `QrSlot` takes `uri` (already validated by `safeOtpauthUri`), loads the encoder with a dynamic `import('qrcode')` (own lazy chunk `browser-*.js`, not in the main bundle), draws a 192px data URL (error correction M, margin 2) shown as `<img alt="QR code for the authenticator app setup">`; on failure or a missing URI a note points to the link and the setup key (still shown). The URI is never logged (the error is swallowed unread), stored or sent. `MFA_COPY.qrPending` replaced by `qrAlt`/`qrUnavailable`.
- Note: the decision file says `qrcode` has "no runtime dependencies"; 1.5.4 depends on `dijkstrajs`, `pngjs` and `yargs` (transitive, all pulled by npm). Not blocking; if the user wants a zero-dependency encoder this is a swap inside `QrSlot` only.
- Tests: `QrSlot.test.jsx` (3, encoder mocked: image + name + URI handed over, failure is silent with a note, no URI no call); `MfaSetupPage.test.jsx` asserts the image; the spec asserts the image is visible and drawn (`naturalWidth > 0`, `data:image/png` src). Gates: lint clean, build OK (lazy chunk present), vitest 2 files / 19 tests, `--list` only for the spec (not run here).
