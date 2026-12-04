# SYS-041: Identity read path switch (`/system/iam/me` or `/iam/me`)

- **Status:** approved (autopilot); Completed 2026-12-04 (run 8)
- **Priority:** P1
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** user decision 2026-12-04 (D4 = 1B), `input/SYSTEM-DECISION-2026-12-04-iam-me-flag-signout.md`
- **Depends on:** SYS-040, SYS-007
- **Gates:** live use needs the IAM `/system/iam/me` alias (IAM run 20) and the gateway rule; [HOST]
- **Copies from the admin app:** none (mnd-admin-webapp keeps `/api/iam/me`, not changed)

## Objective
Read the identity from one constant: `GET /api/system/iam/me` when `iamRoutesLive()`, else `GET /api/iam/me`. Same response shape.

## Scope / Non-scope
- In: `identityPathFor(live)` and `CURRENT_IDENTITY_PATH` in `src/features/iam/api/current-identity-api.js`; unit tests for both states.
- Out: any change to mnd-admin-webapp; any change of the response mapping.

## Acceptance criteria
- Flag off: `GET /iam/me`. Flag on: `GET /system/iam/me`. Nothing else in `src/` hard-codes either path (the 403 refetch guard uses the same constant).

## Ledger
- 2026-12-04 (run 8): built. Strict-stub tests for both paths and the shape (`current-identity-api.test.js`). Existing app tests and Playwright specs run with the flag off and keep stubbing `GET /iam/me`; no spec changed.
- Gates: `npm run lint` pass; `npx vitest run src/features/iam src/app tests --maxWorkers=2` 20 files / 175 tests pass; `npm run build` pass. Full suite: not run (scoped per testing plan).
- Host-only: live `/api/system/iam/me` against IAM after its alias ships and the gateway routes it.
- 2026-12-04 (run 8 host gate, orchestrator): VERIFIED at `bcd43c6` (log `logs/host-gate-system-full-bcd43c6.log`): lint clean, vitest 48 files 356 passed / 1 skipped, build OK, Playwright 30/30 (incl. `oidc-desktop` + `oidc-mobile`). Merged: `main` = `sandbox/main` = `bcd43c6`.
