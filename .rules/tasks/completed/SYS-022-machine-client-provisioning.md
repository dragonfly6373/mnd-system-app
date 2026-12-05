# SYS-022: Machine client provisioning and secret rotation (platform)

- **Status:** Completed (2026-12-05, build run 15; stubbed; live checks [HOST], the IAM rehearsal step 6.1/6.2)
- **Priority:** P2
- **Plan:** [Security and IAM administration](../../plans/04-security-and-iam-administration.md)
- **Specification:** SAD §2 (`/security/clients`), §11 (security and IAM administration); [ADR-002](../../adr/ADR-002-scope-split-with-admin-webapp.md) decision record; `RULES.md` §7, §9
- **Depends on:** SYS-010 (step-up and MFA states), SYS-008, SYS-009
- **Gates:** [CUTOVER] is built behind `VITE_IAM_ROUTES_LIVE` (default off: the route stays `unavailable`), user decision 2026-12-04 (cutover Q5); live checks [HOST]
- **Copies from the admin app:** none (admin TASK-036 was never built; patterns reused from this app: SYS-019 `KeysPanel`/`usePublishableKeys`, `OneTimeSecretDialog`, `useStepUp`)

## Objective
Provision service, POS and Mini App clients and rotate secrets through `POST /system/iam/clients/service|pos|mini-app` and `POST …/{clientId}/secret` (user decision 2026-12-03 (Q20)).

## Scope / Non-scope
- In: one screen under `src/features/security/`, behind `Access.platform('platform.iam.clients.manage')`, route `/security/clients`; confirm dialog naming the target; step-up through `withStepUp`; server-confirmed result; stable error mapping for 403/409/404; strict stubbed e2e with axe and no sideways scroll.
- Out: building before the IAM cutover is live (until then the route stays `unavailable` behind `iamRoutesLive()`); any identity lookup (needs SR-05, typed id only); editing the admin app.

## Acceptance criteria
- Verified against the IAM controller source and docs before coding (SAD §11 row); request/response shapes recorded in the ledger.
- Denial test (missing code, no MFA), step-up test (`STEP_UP_REQUIRED`), 409 test, double-submit guard.
- The client secret is shown once in a dialog, never stored, cached, logged or put in the URL, query cache or test output; closing the dialog discards it.
- Security review note in the ledger (Plan 04 risk rule).

## Implementation steps
1. Re-verify the contract in `/mnd-iam-api/src` and `.rules/iam-api/`; write the SYSTEM-REQ only if a gap appears.
2. Build the feature, stubbed contract tests, e2e (`--list` in the sandbox).
3. Update the SAD row and RULES conventions; move the task on verified completion.

## Ledger
- 2026-12-03 (build run 2): brief written from ADR-002 = B sub-question 3 (user decision 2026-12-03 (ADR-002)): admin TASK-036 moved here, the admin app drops it. Gated on the IAM cutover. Nothing started.

- 2026-12-05 (run 15): ACTIVATED and BUILT under autopilot (user decision 2026-12-04 (cutover Q5): SYS-022 builds now, behind the switch). Contract verified in `/mnd-iam-api/src/main/java/com/mnd/iam/domain/sso/api/MachineClientAdministrationController.java` and `service/MachineClientService.java`: `POST /system/iam/clients/service` `{clientId, scopes[]}` 201 `{clientId, clientSecret}`; `POST .../mini-app` `{clientId}` 201 `{clientId}`; `POST .../{clientId}/secret` 200 `{clientId, clientSecret}`; `.../pos` `{clientId, storeId}` exists but is NOT in this screen (the rehearsal does not use it, checklist 6.3; POS clients wait for a later task: confirmed by user decision 2026-12-05 (batch), item 9; browser-client self-registration stays in IAM configuration only, so the screen has no self-registration option (item 8, information)). Client id pattern `[a-z0-9][a-z0-9._-]{2,63}`; grantable scopes = the five `iam.*` scopes (`GRANTABLE_SCOPES`); 400 bad id/scopes, 403 missing permission or `STEP_UP_REQUIRED`, 409 id taken, 404 rotate of an unknown or Mini App id. Proof: `PLATFORM_ROLE_CHANGE`, target `client:<clientId>`, header `X-Step-Up-Token`, minted per call by `withStepUp`. IAM has NO client list route, so the screen has no list (typed ids); no SYSTEM-REQ written (not needed to rehearse; a list is a follow-up proposal).
- Built: `src/features/security/` `api/clients-api.js`, `utils/clients.js`, `utils/clients-copy.js`, `hooks/useClientMutations.js`, `components/ClientForms.jsx` (service, Mini App, rotate cards; one confirm dialog each), `components/ClientProblem.jsx`, `pages/ClientsPage.jsx`; route `/security/clients` registered in `router.jsx` (route table unchanged: `unavailable` while the switch is off). The secret: stripped from the mutation result inside the mutation function and held in page state only, shown by `OneTimeSecretDialog` (Done needs the "stored" box; its text now says "will not be shown again"), never in a query or mutation cache, URL, storage or log (asserted in the unit test). A ref guard sends one request on a double click.
- Security review note: the secret is in a response body once; no logging of it exists in this app; the input is typed (no lookup); every write is permission-gated server-side and needs a fresh single-use proof for `client:<id>`; a cancelled verification changes nothing; the confirm text of a rotation states that the old secret stops at once. The sandbox cannot check the clipboard permission or the live gateway.
- Verification (scoped per testing plan): `npm run lint` clean; `npx vitest run src/features/security src/app/pages/ClientsPage.test.jsx src/app/routes src/common/components/ui src/features/iam --maxWorkers=2` 28 files, 211 passed; `npm run build` OK. `e2e/oidc-client-provisioning.spec.js` (oidc-desktop and oidc-mobile, 4 tests) listed only (`--list`); it has NOT run (host). Full suite: not run (scoped per testing plan). `router.test.jsx` no longer lists `/security/clients` as "planned" (it is built).
- Q3b check (cutover Q3b): the app already sends the IAM ACCESS token as the bearer (`token-sources.js` returns `user.access_token`; the ID token is kept in memory only for the end-session `id_token_hint`); no source file calls store-api `/auth/login`. Nothing to fix.
