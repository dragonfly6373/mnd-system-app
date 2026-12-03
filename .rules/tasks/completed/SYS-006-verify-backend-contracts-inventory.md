# SYS-006: Verify the backend contract inventory

- **Status:** Completed (2026-12-03)
- **Priority:** P1
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** SAD (all sections), `RULES.md` §7
- **Depends on:** none
- **Gates:** none
- **Copies from the admin app:** none

## Objective
Turn the SAD's mapping into a verified inventory: re-read the backend source and docs for every route the Plan 01–02 screens and the SAD "REAL" rows use, record exact request/response shapes and error codes, and resolve the SAD's "verify" markers before SYS-007 starts.

## Scope / Non-scope
- In: write `specs/backend-contract-inventory.md` (one table per route: method, path, owner backend, permission, step-up, request fields, response fields, error codes, source file and line), covering `GET /iam/me`, the sign-in/MFA/device challenge routes, step-up routes (`/auth/step-up*`, which backend answers them before and after the cutover), `/system/dashboard/summary` (does the `workflows` section accept `read` as well as `operate`, per follow-up 5), `/health` (shape; page versus footer chip), `/system/workflows/**`, `/system/notifications**`, `/system/search-indexes`, `/system/chat-reports**`, `/system/ui/**`, `/system/iam/**`, `/stores/{storeId}/publishable-keys**` (exact platform guard), client provisioning request/response shapes; confirm the 23-code IAM catalog against store's 21 and record the difference; update the SAD rows and §18 register where facts changed.
- Out: writing any request file; changing backend repositories.

## Acceptance criteria
- Every route used by SYS-007 to SYS-011 has a verified inventory row with a source reference.
- Each "verify" marker in the SAD is resolved or converted into a numbered `SR-nn` entry.
- The inventory states, per route, whether it is reachable through the gateway today or only after the cutover.
- No claim without a source path.

## Implementation steps
1. Read store controllers/services/DTOs and IAM controllers/DTOs; read the processed requests under `/contracts/*/processed/` for answered details.
2. Write the inventory; fix the SAD in the same commit.
3. List any contradictions found between docs and source in the ledger as candidate `SYSTEM-REQ` Clarifications (do not write them).

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. Known open verifications: `/health` shape; dashboard `workflows` section permission after follow-up 5; step-up route ownership before/after the cutover; exact response shapes of the client-provisioning routes.
- 2026-12-03 (build run 3, autopilot: activated and completed in one run): wrote `specs/backend-contract-inventory.md` (R1-R8, IAM routes for SYS-021/022, marker resolutions, candidate clarifications). Fixed the SAD: dashboard `workflows` accepts `read` or `operate`; `/health` is plain-text liveness (SYS-017 = footer chip); MFA and new-device steps are issuer pages (no SPA `/auth/mfa`, `/auth/device` screens); step-up ownership noted.
- Findings: C-1 who mints the step-up proof after the cutover (store `/auth/step-up*` vs IAM consume; candidate Clarification, not written; needed before live step-up); C-3 no gateway-reachable operator MFA enrollment route (SR-02, SYS-010 writes it).
- ASSUMPTION (needs user confirmation): the SPA has no MFA challenge or device screens because the OIDC flow runs both steps on IAM pages (IAM ADR-004). SAD rows edited accordingly (`specs/02-1_SAD_System_Webapp.md` lines 39-40 and the route table row 1).
- Gates: documentation only; no code. Full suite: not run (scoped per testing plan). Acceptance met: every route used by SYS-007..SYS-011 has a row with source; markers resolved; gateway column present. Not verified (stated in the file): trusted-device view fields, client step-up target string, role route details.
- Host evidence (run 3, scoped gate at `40238a8`, log `logs/host-gate-system-scoped-40238a8.log`): npm ci OK, lint clean, vitest 254 passed / 1 skipped, build OK (dev-adapter check clean), Playwright 17/18. The one failure was `[mobile] e2e/sign-in.spec.js:6` (account popover off-screen at phone width, SYS-009 shell); fixed in `414b6ac` with a viewport guard in `signOut()`; host e2e re-run pending. Full suite: not run (scoped per testing plan).
