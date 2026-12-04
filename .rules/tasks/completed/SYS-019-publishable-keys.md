# SYS-019: Cross-store publishable keys (platform)

- **Status:** approved (autopilot); Completed 2026-12-04 (run 6, stubbed; live checks [HOST])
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
- 2026-12-04 (run 6): BUILT. New feature `src/features/security/` (`api/publishable-keys-api.js`, `hooks/usePublishableKeys.js`, `components/{KeysPanel,ChannelsDialog,WriteProblem}.jsx`, `pages/PublishableKeysPage.jsx`, `utils/publishable-keys{,-copy}.js`, `index.js`); route `/security/publishable-keys` now built (route table, router, navigation). Contract written into `specs/backend-contract-inventory.md` §3b; SAD row and plan 03 updated. No admin copy (nothing to record in the shared-code ledger), no `src/styles/` change (no design-sync).
- The one-time token: the create mutation hands it to the component state and returns the answer WITHOUT it, so neither the query cache nor the mutation cache holds it (test checks both, the DOM after "Done", URL and storage). The dialog cannot be dismissed without the "stored" checkbox.
- Double-submit: TanStack reports `isPending` one tick late, so `KeysPanel` has a ref guard (`once`) on top of the pending buttons (test: two synchronous clicks send one POST).
- Unique names on the page: "Store ID", "Key title", "Sales channel IDs" (create form), dialog-only "Channel IDs to add/remove", row buttons "Change channels of <key>" and "Revoke <key>"; specs use exact names ("Store ID (required)", "Key title (required)").
- ASSUMPTION (needs user confirmation): the store ID and channel IDs are validated only as "no spaces/slashes, at most 255 characters" because the backend declares them as plain strings (`@NotBlank`). `src/features/security/utils/publishable-keys.js`.
- ASSUMPTION (needs user confirmation): the list is not paginated or sorted (the route returns all keys of the store). `src/features/security/components/KeysPanel.jsx`.
- Gates: `npm run lint` pass; vitest `src/features/security src/app src/common/testing tests` 18 files / 117 tests pass (new: api, input rules, page with denial, no-MFA, step-up retry, cancel, double submit, token absent from caches, revoked key 422, 409); `npm run build` pass (dev-adapter check clean); Playwright `--list` `publishable-keys.spec.js` and `shell.spec.js` (navigation expectation updated): 14 tests in 2 files. Playwright run: host gate. Full suite: not run (scoped per testing plan).
- Host-only: live list/create/revoke against store-api with a real step-up proof; Playwright run. Backlog proposal: a store picker needs SR-08.
- Host evidence (run 7, orchestrator): gate at `61318d7` (log `logs/host-gate-system-scoped-61318d7.log`): lint clean, vitest 47 files 322 passed / 1 skipped, build OK, Playwright 28/28 (includes `publishable-keys.spec.js` and `shell.spec.js`, desktop + mobile). `main` = `sandbox/main` = `61318d7`. Still host-only: live list/create/revoke against store-api with a real step-up proof. The two ASSUMPTIONs above (ID validation, unpaginated/unsorted list) are with the user.

- 2026-12-04 (run 10): SR-08 FILED: `/contracts/backend-requests/SYSTEM-REQ-2026-12-04-platform-store-lookup.md` (checked the route matrix and controllers: only `GET /stores/{storeId}`, no list). The store id stays typed until the store answers.

- 2026-12-04 (run 11): SR-08 ANSWERED by the store (run 41); intake: `.rules/input/STORE-ANSWER-2026-12-04-platform-store-lookup.md` (original moved to `/contracts/system-notes/processed/`). Picker built in this run (see below).

## Run 11 extension: store picker (SR-08)
- Brief (approved under autopilot): replace the typed store ID with a searchable picker over `GET /system/stores` (debounced `q`, "Load more" paging, keyboard-accessible combobox, loading/empty/error states, ID stays visible). Out: a `kind` filter, a typed-ID fallback, SYS-024.
- Built: `src/features/security/api/stores-api.js`, `hooks/useStores.js` (`useInfiniteQuery`, enabled only while the picker is open), `components/StorePicker.jsx` (APG list-autocomplete combobox: `role=combobox`, `aria-activedescendant`, arrows/Home/End/Enter/Escape; "Load more stores" is the last option; status line is a polite live region), `src/common/hooks/useDebouncedValue.js` (300 ms). `validateStoreId` and the "Load keys" button were removed. The page already sits behind `platform.api_keys.manage` in the route table, the code the store's lookup route needs, so the picker is gated by the route guard; a test checks the picker is absent without the code. A 403 from the lookup shows the shared "Access denied" error.
- Specs: `e2e/publishable-keys.spec.js` stubs `GET /system/stores` (strict), picks the store by exact names (`combobox "Store (required)"`), checks the option is inside the viewport; `--list` shows 2 tests (desktop, mobile); not run (host).
- ASSUMPTION (needs user confirmation): no typed-ID fallback when the lookup fails (a 404 or an outage blocks the screen until the lookup works); `src/features/security/components/StorePicker.jsx`. Store ASSUMPTIONs carried: permission `platform.api_keys.manage` and `status: "active"` for every store (ADR-091 D4, D5); the `status` is not shown.
- Gates: `npm run lint` clean; vitest PublishableKeysPage, security feature, common/hooks, src/app, tests/architecture all pass (new tests: 6 picker cases, api, hook); `npm run build` OK. No `src/styles/` change (existing `.combobox`, `.listbox`, `.option`); no admin copy, no ledger row needed. Full suite: not run (scoped per testing plan).
- Host-only: Playwright run of the updated spec; live lookup against store-api.

- Host evidence (run 11, orchestrator): scoped gate at `141b1dd` (log `logs/host-gate-system-scoped-141b1dd.log`): lint clean, vitest 54 files 406 passed / 1 skipped, build OK, Playwright `publishable-keys.spec.js` + `ui-defaults.spec.js` 4/4 (desktop + mobile), repeated 3x: 12/12. Run 11 merged: `main` = `sandbox/main` = `141b1dd`. The picker spec change has now run on the host.
