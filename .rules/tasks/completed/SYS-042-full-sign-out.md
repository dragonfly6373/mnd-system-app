# SYS-042: Full sign-out (revoke, clear, IAM end-session redirect)

- **Status:** approved (autopilot); Completed 2026-12-04 (run 8, stubbed; live end-session is [HOST])
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** user decision 2026-12-04 (D6 = 3B); ADR-001 D7 amendment; SR-01 answer (`/connect/logout` with `id_token_hint` works)
- **Depends on:** SYS-007
- **Gates:** live check [HOST]: IAM must have the post-logout redirect URI registered for `system-web` (dev and prod origins)
- **Copies from the admin app:** none

## Objective
Sign-out ends the IAM SSO session too: revoke the refresh token, remove the user from memory, clear the query cache, redirect to the end-session endpoint with `id_token_hint` and `post_logout_redirect_uri`.

## Scope / Non-scope
- In: `endSession()` on the OIDC token source (ID token held in a closure variable only), `logout()` in the session store, `postLogoutRedirectUri` in `readOidcConfig` (`VITE_OIDC_POST_LOGOUT_REDIRECT_URI`, default `<origin>/`, `.env.example`), unit tests, one Playwright spec against a stubbed issuer.
- Out: IAM registration of the URI (IAM's task); any storage of tokens.

## Acceptance criteria
- Order: local session ends (token null, cache cleared by the services wiring) -> revoke -> removeUser -> `signoutRedirect({ id_token_hint, post_logout_redirect_uri })`.
- A failed revocation (or a failing end-session step) never leaves the person signed in; the redirect still happens after a failed revocation.
- The renewal-failure path keeps using `signOut()` (no redirect).
- The ID token is never in Storage, a cookie or a URL.
- Landing: the issuer returns to `<origin>/`, which leads to the sign-in page.

## Ledger
- 2026-12-04 (run 8): built. `token-sources.js`: `endSession()`, shared `forgetSession()`; `signOut()` stays local. `session-store.js` `logout()` calls `endSession` when the source has it. Landing is the existing `/` -> `/login` path (no new page). The signed-out notice ("Your identity provider session may still be active") stays for the case where the end-session step fails.
- Playwright: new `e2e/oidc-sign-out.spec.js` runs on two new projects (`oidc-desktop`, `oidc-mobile`) served by a second dev server (port 5298, `VITE_OIDC_ISSUER=https://iam.e2e.test`, `VITE_OIDC_CLIENT_ID=system-web`; see `playwright.config.js`). The issuer is stubbed entirely in the browser (discovery, authorize 302, token with ID token and refresh token, revoke, end-session 302 back to the app root); the spec asserts revoke before end-session, `token_type_hint=refresh_token`, `id_token_hint`, `post_logout_redirect_uri`, the sign-in landing and no ID token in storage. NOT run here (no browser in this sandbox): `--list` only; first real run is on the host. Risk to check on the host: the stub's ID token must pass oidc-client-ts claim validation (nonce is echoed from the authorize request).
- Gates: `npm run lint` pass; `npx vitest run src/features/iam src/app src/common/config tests --maxWorkers=2`: all pass (new: 6 token-source cases, 2 session-store cases, 1 App case, 1 env case); `npm run build` pass; `npx playwright test --list` 30 tests in 8 files (new: `oidc-sign-out.spec.js` x2). Full suite: not run (scoped per testing plan).
- Host-only: live end-session against IAM with the registered post-logout URI; the Playwright run of the new spec.
- 2026-12-04 (run 8 host gate, orchestrator): the first FULL host gate at `66f71c1` was red: `e2e/oidc-sign-out.spec.js` failed (5 of 6 repeats, both projects). Cause was a spec race, not a product bug: it asserted the issuer event log as soon as the sign-in heading appeared, but `logout()` signs out locally first and the revoke + end-session redirect follow. Fix `bcd43c6` (orchestrator): `expect.poll` for the end-session event before asserting the order (passed 6/6).
- Re-gate at `bcd43c6` (log `logs/host-gate-system-full-bcd43c6.log`): lint clean, vitest 48 files 356 passed / 1 skipped, build OK, Playwright 30/30. Merged: `main` = `sandbox/main` = `bcd43c6`.
- LESSON for every spec: when the UI updates before an asynchronous side effect (redirect, request), wait for the side effect (`expect.poll`, `page.waitForRequest`) before asserting it; never assert a request log right after a visible state change.
