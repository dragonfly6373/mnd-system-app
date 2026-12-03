# SYS-019: Cross-store publishable keys (platform)

- **Status:** Proposed (brief written 2026-12-04, build run 6; not started). Autopilot approved the brief; build is the next task in roadmap order.
- **Priority:** P2
- **Plan:** [Platform operations](../../plans/03-platform-operations.md)
- **Specification:** SAD §2 (`/security/publishable-keys`, `platform.api_keys.manage`), §11 row "Cross-store publishable API keys"; RULES §7, §9; SAD one-time-secret and step-up-write journeys.
- **Depends on:** SYS-010 (step-up, done), SYS-008, SYS-009
- **Gates:** none for the typed-id version; the store picker needs [SR-08] (not filed). Live checks [HOST]. Host: NEW (admin's route table lists staff publishable keys as "planned", not built; checked 2026-12-04).

## Contract verified in `/mnd-store-api` (`PublishableKeyStaffController`, `PublishableKeyStaffService`, DTOs under `storeconfig/dto`)
- `GET /stores/{storeId}/publishable-keys` -> list of `{ id, redacted, title, createdBy, createdAt, lastUsedAt, revokedAt, salesChannelIds[] }` (never a token).
- `GET /stores/{storeId}/publishable-keys/{keyId}` -> same shape.
- `POST /stores/{storeId}/publishable-keys` body `{ title (required, <=255), salesChannelIds (<=20) }` -> `{ id, token, redacted, title, createdBy, createdAt, salesChannelIds }`; `token` is returned ONCE. Step-up: `X-Step-Up-Token`, action `STORE_SETTINGS_CHANGE`, target = the store id.
- `PATCH .../{keyId}` body `{ addSalesChannelIds, removeSalesChannelIds }` (each <=20, at least one non-empty, none in both; a revoked key can only lose links). Same step-up.
- `DELETE .../{keyId}` = revoke, returns the key with `revokedAt`. Same step-up.
- Permission: `platform.api_keys.manage` (MFA) on any store, or the store's own staff rules; this app builds for the platform code only.

## Scope / Non-scope
- In: `src/features/security/` (shared with SYS-021/022 later), route `/security/publishable-keys` behind `Access.platform('platform.api_keys.manage')`; typed store id then list; create with confirm dialog, `withStepUp` (`STORE_SETTINGS_CHANGE`, target store id), a one-time token dialog (copy button, "I stored it" close, never in the query cache, URL, log or toast); link/unlink sales channels (typed channel ids, no channel list route is verified); revoke with confirm; stable error mapping 403/404/409/422; strict stubbed unit and e2e tests with axe, exact names, no sideways scroll at phone width.
- Out: a store picker (SR-08); secret keys (never in the browser, ADR-038 D8); editing the admin app.

## Acceptance criteria
- Denial test (missing code, no MFA), step-up retry test, token shown once and absent from the cache after close, double-submit guard, revoked key cannot gain links (UI explains the 409/422), strict stubs.
- Every landmark/region name and field label unique on its page (run 5 lesson); specs use exact names.

## Implementation steps
1. Write the contract into `specs/backend-contract-inventory.md`; route-table entry; API module and keys.
2. Page, dialogs, copy module, tests; e2e (`--list` in the sandbox).
3. Update the SAD row and RULES conventions; move the task on verified completion.

## Ledger
- 2026-12-04 (build run 6): brief written and approved under autopilot; contract verified from store source. Not built in this run (run limited to the fixes, D1/D2 records and D1 build).
