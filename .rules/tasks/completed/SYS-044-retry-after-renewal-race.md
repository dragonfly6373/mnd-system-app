# SYS-044: One renewal and one retry after a 401 (renewal race)

- **Status:** approved (autopilot); Completed 2026-12-04 (run 8)
- **Priority:** P1 (review finding)
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** run-8 review finding; user decision 2026-12-04 (D1) renewal
- **Depends on:** SYS-007, SYS-004
- **Gates:** none
- **Copies from the admin app:** none (the HTTP client change is this app's own; the admin copy in the shared-code ledger stays as copied, with this app's divergence noted below)

## Objective
`handleUnauthorized` expired the session at once when a 401 carried the current token, so a request that raced a renewal could sign the person out. Now: a 401 for the CURRENT token tries ONE renewal (sharing the single in-flight `renew()`), and the request is retried once with the new token; expire only if the session cannot renew, the renewal fails, or the retry is also 401. A 401 with an OLDER token retries with the current one. A request carrying a step-up proof is never retried.

## Scope / Non-scope
- In: `http-client.js` (`onUnauthorized` may resolve `true` for one retry; context `{ accessToken, retryable, retried }`; no retry for the retry itself, an explicit Authorization header, an `X-Step-Up-Token` proof, an aborted signal, or an unchanged token); `session-store.js` `handleUnauthorized` (async, returns whether to retry); tests.
- Out: retrying other statuses; changes to the renewal timer or its attempt limits.

## Acceptance criteria
- Current-token 401 on a renewable session: one renewal, session kept, retry with `AT-2`; shared in-flight renewal (one `renew()` call for concurrent 401s).
- Renewal failure: session `expired` with failure step `renew`, refresh token dropped, no retry. Non-renewable session: expires at once (as before).
- 401 on the retry: thrown, session expired, no second renewal.
- Older-token 401: retry with the current token, no renewal, session kept.
- Step-up proof requests and challenge-token requests: 401 surfaced, no retry (a proof-carrying request still renews the session).

## Ledger
- 2026-12-04 (run 8): built. Tests: `session-store.test.js` (7 new cases incl. the in-flight sharing), `http-client.test.js` (5 retry cases; the existing 401 case now expects the extended context), `App.test.jsx` (end to end: `/iam/me` 401 -> renew -> retry with `AT-2`, session kept).
- Confirmed by user decision 2026-12-04 (`input/SYSTEM-DECISION-2026-12-04-final-batch.md`): a non-idempotent request without a step-up proof (a plain POST) is retried once after a 401, on the reasoning that a 401 is rejected before the handler runs. `src/common/api/http-client.js` (the `retryable` computation).
- Gates: `npm run lint` pass; `npx vitest run src/common/api src/features/iam src/app tests --maxWorkers=2` 22 files / 229 tests pass; `npm run build` pass. Full suite: not run here (scoped per testing plan; the run-end full suite is recorded in the SYS-044 follow-up below). No Playwright spec changed.
- 2026-12-04 (run 8 host gate, orchestrator): VERIFIED at `bcd43c6` (log `logs/host-gate-system-full-bcd43c6.log`): lint clean, vitest 48 files 356 passed / 1 skipped, build OK, Playwright 30/30 (incl. `oidc-desktop` + `oidc-mobile`). Merged: `main` = `sandbox/main` = `bcd43c6`.
