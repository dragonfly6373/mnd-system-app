# SYS-004: Build the API and query clients

- **Status:** Completed (2026-12-03, build run 2; autopilot)
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** `RULES.md` §9; SAD §1, §14, §15; ADR-001 D3, D7
- **Depends on:** SYS-002
- **Gates:** none
- **Copies from the admin app:** `src/common/api/` (`http-client.js`, `api-error.js`, `ApiClientProvider.jsx`, tests), `src/common/query/` (`query-client.js`, `query-keys.js`, `query-conventions.test.jsx`), `src/common/config/env.js` (+ test), `src/common/utils/` (`form-errors.js`, `date-range.js`, `format.js` as needed; money utilities only if a planned screen needs them)

## Objective
Provide the one HTTP client, error model, query client and env reader that every feature uses, exactly as the conventions in `RULES.md` §9 describe.

## Scope / Non-scope
- In: envelope unwrapping to `{ data, meta }`, `ApiRequestError` with `kind` from status, request id capture, `Authorization` from a session supplier (the session store itself is SYS-007), refusal of `sk_…` tokens and secret-key headers, `Idempotency-Key` support, FormData support, step-up header passthrough, 401 callback with the sent token, abort `signal`, base URL from `VITE_API_BASE_URL` (default `/api`, trailing slashes trimmed), `readApiConfig`, `readOidcConfig`, `iamRoutesLive()` (`VITE_IAM_ROUTES_LIVE`), query client (retry only network/5xx, max 2, mutations never), `createQueryKeys`.
- Out: any endpoint function; session store; step-up UI.
- Not copied: store/currency/money helpers unless needed; the `ui-preferences-api.js` (UI defaults are SYS-016).

## Acceptance criteria
- Unit tests with a stubbed `fetchImpl` cover: success unwrap with and without `meta`; each status → `kind`; unreadable body → `server`; no response → `network`; 401 invokes the callback with the token that was sent; `sk_` refusal; explicit `Authorization` wins; `Idempotency-Key`; FormData sets no JSON content type; the abort signal.
- `common/api` and `common/query` import no React and no hooks (lint-enforced from SYS-002).
- `env.js` tests: default base URL, trailing-slash trimming, OIDC disabled when issuer or client id is missing, `iamRoutesLive()` only for the string `true`.
- `RULES.md` §9 matches the implemented names (update where it differs).

## Implementation steps
1. Copy the files; strip store-context and admin-only branches; keep names so ledger diffs stay readable.
2. Adapt the 401 and error-code handling to branch on HTTP status first (accept `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN` for 401/403).
3. Run `npm run lint`, `npm test`; record counts in the ledger.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. Note for the executor: the store notice `2026-12-03-envelope-codes-unauthorized-forbidden.md` says the 401/403 codes change at the IAM cutover; both must keep working.
- 2026-12-03 (build run 2): copied the clients as-is (ledger rows). Added `@tanstack/react-query` 5.107.1 (the admin pin; required by the brief). 401/403 handling already branches on the HTTP status and accepts `VALIDATION_ERROR`/`UNAUTHORIZED`/`FORBIDDEN` (both sides of the IAM cutover); no adaptation was needed. `readOidcConfig` is kept for SYS-007. The admin test files cover every acceptance case (status to kind, unreadable body, network, 401 token callback, `sk_` refusal, explicit Authorization, Idempotency-Key, FormData, abort).
- Gates: `npm run lint` pass (plain-module React ban applies); `npx vitest run src/common --maxWorkers=2` 56/56 pass; `npm run build` pass. Full suite: not run (scoped per testing plan).
- 2026-12-03 (orchestrator): PASSED on host full gate at 7cd023f (orchestrator, 2026-12-03): npm ci, lint, vitest 97 passed / 1 skipped, build (initial JS 69.6 kB gzip), Playwright smoke 2/2. Log `logs/host-gate-system-full-7cd023f.log`.
