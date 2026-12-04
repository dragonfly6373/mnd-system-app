# SAD: System Web App (`mnd-system-webapp`)

- **Status:** Draft v1 (setup run 1, 2026-12-03). Intended behavior plus the verified backend mapping. Backend contracts remain the backends' (`RULES.md` §7).
- **Sources read for this version (read-only):** store `specs/02-9_SAD_System_Management.md` §13–§14; store controllers (`/system/**`, `/stores/{storeId}/publishable-keys`, `/health`, `/invites`, `/keys`) and `PlatformPermission`; IAM controllers (`PlatformRoleController`, `PlatformPermissionController`, `MfaResetController`, `StepUpController`, `MachineClientAdministrationController`, `StoreDirectoryController`, `CurrentIdentityController`, `TrustedDeviceController`) and `PlatformPermission`; IAM `E07-T04_CLIENT_ONBOARDING.md`; user decision files under `/contracts/`; the admin `route-table.js`.
- **Host column:** decided by ADR-002 = B (user decision 2026-12-03 (ADR-002)). `NEW` = no app hosts it today, built here; `ADMIN` = built in `mnd-admin-webapp`, stays there, **not built here** (the task IDs are not planned); `HERE (from admin)` = admin TASK-035/036, moved here, blocked on the IAM cutover.
- **Status legend:** `REAL` = route exists in store-api source/SAD; `REAL-IAM` = route exists in mnd-iam-api and is reachable at `/api/system/iam/**` only after the cutover (user decision 2026-12-03 (decision 25)); `NEEDS SR-nn` = no route, see the register in §10; `NOT BUILT (proposal)` = documented by the backend as a proposal.

## 1. Contract conventions
- Base URL `/api` (browser) → `/system/...` (backend). No `/api/v1/sys`.
- Envelope `{ data, meta, errors }`. Lists: `meta { total, page, limit, cursor? }`, `page` counts from 0, `limit` 1–100 (some 1–200). Errors: `errors[] { code, message, reason?, field? }`; branch on HTTP status first, then stable `code`/`reason`.
- Auth: signed-in staff identity (person token). **API keys are `403`** on platform routes. Platform permissions are effective only when the identity has an enabled MFA factor; otherwise the grant list is empty and the routes answer `403`.
- Step-up: `X-Step-Up-Token` after `403 STEP_UP_REQUIRED` (ADR-029). IAM `StepUpAction` values today: `PLATFORM_ROLE_CHANGE` (used by role grant/revoke, role-permission edits with target `roleId:code`, MFA reset with target `mfa-reset:<id>`, client provisioning), plus store/payment/phone actions this app does not use. A new action value is a forward migration in IAM (append-only).
- `Cache-Control: private, max-age=30` on the dashboard summary; the server keeps no cache.

## 2. Route map and access rules (proposed; one route table, `RULES.md` §8)
| App route | Title | Access (`Access.platform(any of)`) | Host | Task |
| --- | --- | --- | --- | --- |
| `/auth/callback` | Sign-in callback | public | NEW | SYS-007 |
| `/` | Platform home | `Access.SESSION` (sections by code) | NEW | SYS-009, SYS-011 |
| `/access-denied`, `/enroll-mfa` | States | `Access.SESSION` | NEW | SYS-008, SYS-010 |
| `/workflows`, `/workflows/:workflowId/:transactionId/:runId` | Workflows, run | `platform.workflows.read` or `operate` | ADMIN | SYS-012 not planned |
| `/notifications` | Notification log and providers | `platform.notifications.read` | ADMIN | SYS-013 not planned |
| `/search-indexes` | Search indexes | `platform.search.read` | ADMIN | SYS-014 not planned |
| `/chat-reports`, `/chat-reports/:reportId` | Chat reports | `platform.chat.moderate` | ADMIN | SYS-015 not planned |
| `/ui-defaults` | UI defaults | `platform.ui.defaults.manage` | NEW | SYS-016 |
| `/health` | Service health | `Access.SESSION` (public route; plain-text liveness, SYS-006) | NEW | SYS-017 |
| `/events` | Event outbox | `platform.workflows.read` or `operate` (SR-03 answered) | NEW | SYS-018 |
| `/security/publishable-keys` | Publishable keys | `platform.api_keys.manage` | NEW | SYS-019 |
| `/security/roles`, `/security/roles/:roleId`, `/security/audit` | Platform roles, audit | `platform.roles.grant` / `manage` | ADMIN | SYS-023 not planned |
| `/security/mfa-reset` | MFA reset | `platform.iam.mfa.reset` | HERE (from admin) | SYS-021 [CUTOVER] (built run 15, behind the switch) |
| `/security/clients` | Client provisioning | `platform.iam.clients.manage` | HERE (from admin) | SYS-022 [CUTOVER] (built run 15, behind the switch) |
| `/security/identities` | Identity lookup | needs a code (SR-05) | NEW | SYS-024 |
| `/local-market/**`, `/feedback/**`, `/pricing/survey-rewards` | Platform market, feedback, pricing | `platform.localmarket.manage`, `platform.feedback.*.manage`, `platform.promotion.manage` | ADMIN | SYS-020 not planned |

## 3. Domain: session and identity
| Screen / journey | Backend | Status |
| --- | --- | --- |
| Sign in (OIDC code + PKCE at the IAM issuer, callback, exchange as admin TASK-004) | issuer discovery/token endpoints; `/auth/login` today; IAM-issued tokens after the cutover | REAL; the client registration and token audience need user/IAM action (ADR-001 D4, SR-01) |
| MFA challenge | Issuer page `/login/mfa` inside the authorization flow (IAM ADR-004); no SPA screen | REAL (SYS-006) |
| New-device verification | Issuer page `/login/device` inside the authorization flow; no SPA screen | REAL (SYS-006) |
| Current identity and grants | `GET /iam/me` | REAL (store and IAM); grants empty without MFA |
| Step-up dialog (phone code or TOTP) | `POST /auth/step-up`, `/auth/step-up/completion`, `/auth/step-up/totp` | REAL; `/api/auth/step-up*` reaches store-api before and after the cutover (SYS-006 R2-R4; C-1 RESOLVED by user decision 2026-12-04 (D2): the gateway routes `/api/auth/step-up/**` to mnd-iam-api at the cutover; no client change) |
| "Enroll MFA" explanation for a person with empty platform grants | `GET /iam/me`; enrollment is owned by IAM's own pages (`/auth/mfa` enrollment) | REAL; the link target is an IAM page (SR-02 ANSWERED 2026-12-03 by IAM: no issuer page exists; enrollment is JSON routes `/auth/mfa/enrollment`, reachable same-origin as `/api/auth/mfa/**` after a gateway rule; SR-02 RESOLVED by user decision 2026-12-04 (I1): this app builds the setup screen on those routes (SYS-045), the gateway routes `/api/auth/mfa/**` to mnd-iam-api; with `iamRoutesLive()` off the text-only guidance stays) |
| Sign out, session expiry | revoke + clear memory/cache + issuer end-session redirect (D6, SYS-042) | REAL (as admin) |
| Trusted devices list and revoke (own) | `GET /auth/devices`, `DELETE /auth/devices/{deviceId}` | REAL-IAM; optional (SYS-010) |

## 4. Domain: platform home (SYS-011)
`GET /system/dashboard/summary` returns `generatedAt` plus the sections the caller may read: `workflows` (`platform.workflows.operate`: `failed`, `running`, `oldestFailedAt`), `notifications` (`platform.notifications.read`: `failedLast24h`, `pendingOlderThan1h`), `search` (`platform.search.read`: `activeVersionStatus`, `lastSyncError`, `lastSyncAt`). A caller with none of the three gets `403`. REAL. The `workflows` section is returned for `platform.workflows.read` or `operate` (verified in SYS-006, `DashboardSummaryService.java:68-69`). The `moderation` section is not built. Cards link to the screen of the same domain **only if that screen is hosted here** (ADR-002); otherwise the card is information only.

## 5. Domain: workflows (SYS-012, ADMIN under B)
| Screen | Backend | Status |
| --- | --- | --- |
| Run list, filter by `workflowId`, `state` (default `failed`) | `GET /system/workflows?workflowId&state&page&limit` (`platform.workflows.read` or `operate`) | REAL |
| Run detail (`workflowId, transactionId, runId, state, lastStep, lastStepStatus, checkpointCount, retentionTime (seconds), purgeAfter, createdAt, updatedAt`) | `GET /system/workflows/{workflowId}/{transactionId}/{runId}` | REAL; context and step data are never returned |
| Resume a failed run | `POST …/resume` (`operate`); `409 workflowNotFailed`, `404` | REAL |
| Cancel an unfinished run (no compensation) | `POST …/cancel` (`operate`); `409 workflowNotCancelable` | REAL |
| Step timeline, payload/stack inspector | none | NEEDS SR-04 (not recommended: backend redacts by design) |
Journey (resume): operator opens a failed run → reads state, last step, age → "Resume" opens a confirm dialog that states what happens ("the owning flow continues from its checkpoints; completed steps are not repeated") → server answer replaces the cached run; `409`/`404` close the dialog, explain, and reload; unknown outcome says to check the run first.

## 6. Domain: notifications (SYS-013, ADMIN under B)
`GET /system/notifications` (filters `status`, `channel`, `providerId`, `resourceType`, `resourceId`, `from`, `to`; `page`, `limit`) and `GET /system/notifications/providers`, both `platform.notifications.read`. REAL, read-only; the recipient and payload are never returned. Retry of a failed row: NOT BUILT (proposal, needs the idempotency rule). Template editing, test-event trigger: no route (NEEDS SR-06, not recommended now).

## 7. Domain: search indexes (SYS-014, ADMIN under B)
`GET /system/search-indexes` (`platform.search.read`): indexes with versions, `activeVersion`, newest `sync` and a masked one-line `error`. REAL, read-only. Reindex/full sync: NOT BUILT (proposal; no rebuild job writes these tables). The catalog search route `GET /search` is a storefront feature, not part of this app.

## 8. Domain: event outbox and recovery (SYS-018, SYS-031)
ANSWERED (SR-03, store ADR-090, `input/STORE-ANSWER-2026-12-04-event-outbox-operator-routes.md`). `GET /system/events?state=pending|processed|dead&type=&page=&limit=` (limit 1-100, default 20, page from 0, newest first; items without payload, `lastError` first line <= 200 chars) and `POST /system/events/{id}/requeue` (204; 404; 409 `DOMAIN_CONFLICT` with message prefix `eventNotDead:` = already handled). Screen on `platform.workflows.read` or `operate`, requeue on `operate`, no step-up (store ASSUMPTIONs). Not built: detail route, dashboard counts.

## 9. Domain: service health (SYS-017)
`GET /health` (public, store-api and IAM `HealthController`) answers the plain text `ok` (no envelope, no detail); `/health/liveness` and `/health/readiness` (database) answer text and 503 (SYS-006, `specs/backend-contract-inventory.md` R6). It is liveness, so SYS-017 is a status chip in the shell footer, not a page. Flyway/schema versions: no route (rejected in the draft summary).

## 10. Domain: platform configuration and moderation
| Screen | Backend | Status |
| --- | --- | --- |
| System default layouts / views (list zone/entity, write default, delete default) | `GET/PUT/DELETE /system/ui/layouts/{zone}/default`, `/system/ui/views/{entity}/default` (`platform.ui.defaults.manage`; audit `ui.layout_default_saved`); the list of existing defaults is `GET /system/ui/{layouts,views}/defaults` (SR-07 answered, built run 11); reading a zone's default is the caller's own read `GET /system/ui/layouts/{zone}` (`source: system`) | REAL for read/write by known zone/entity name; **NEEDS SR-07 (filed 2026-12-04)** for listing which zones/entities have a default (no list route) |
| Chat reports queue, detail with transcript, resolve (`dismissed` / `actioned` + note; `409 alreadyResolved`) | `GET /system/chat-reports?status&page&limit`, `GET …/{reportId}`, `POST …/{reportId}/resolve` (`platform.chat.moderate`) | REAL; ADMIN (user decision 2026-12-04 (follow-up 8)) |

## 11. Domain: security and IAM administration
| Screen / journey | Backend | Permission | Status |
| --- | --- | --- | --- |
| Platform roles list | `GET /system/iam/platform-roles` | `platform.roles.grant` or `manage` | REAL-IAM; ADMIN (TASK-032) |
| Grant / revoke a role | `POST …/{roleId}/assignments`, `DELETE …/{roleId}/assignments/{userId}` + `X-Step-Up-Token` (`PLATFORM_ROLE_CHANGE`, target `roleId:userId`) | `platform.roles.grant` | REAL-IAM; ADMIN; the user is identified by typed id (no lookup, user confirmation 2026-12-04 (G)) |
| Edit role permissions | `POST …/{roleId}/permissions`, `DELETE …/{roleId}/permissions/{code}` + step-up (target `roleId:code`); `GET /system/iam/platform-permissions` catalog | `platform.roles.manage` | REAL-IAM; `409 templatePermission` for template permissions |
| Role change audit | `GET /system/iam/platform-roles/audit?roleId&userId&page&limit` (page from 0, limit 1–200, default 50) | roles `manage` or `grant` | REAL-IAM; history starts at IAM migration V017 |
| Administrative MFA reset | `POST /system/iam/identities/{identityId}/mfa-reset` → `204`; proof `PLATFORM_ROLE_CHANGE` target `mfa-reset:<id>`; `403` actor lacks permission, `409` actor = target or target has no enabled factor | `platform.iam.mfa.reset` | REAL-IAM, gateway-gated; HERE (admin TASK-035 moved here, ADR-002 B) |
| Machine client provisioning (service, POS, Mini App) and secret rotation; secret in the response once | `POST /system/iam/clients/service|pos|mini-app`, `POST …/{clientId}/secret` + step-up | `platform.iam.clients.manage` | REAL-IAM, gateway-gated; HERE (admin TASK-036 moved here, ADR-002 B); request/response field shapes verified in SYS-022 |
| Cross-store publishable API keys (list, create with step-up, update, delete) | `/stores/{storeId}/publishable-keys[...]` (store-api; the platform code `platform.api_keys.manage` is accepted on any store) | `platform.api_keys.manage` | REAL; the store is chosen with a searchable picker over `GET /system/stores` (SR-08 answered; built in run 11, stubbed); before that a typed id (run 6) |
| Identity lookup and MFA status (who is this user id; has MFA; last sign-in) | none | needs a code | NEEDS SR-05 (IAM) |
| Platform invites (list, revoke, create platform staff) | `/invites` is store-scoped create/accept | needs a code | NEEDS SR-09 (IAM) |
| Sessions and trusted devices of another person (revoke) | `/auth/devices` is own-only | needs a code | NEEDS SR-10 (IAM), deferred |
| Cross-domain audit trail (who changed what) | only `platform-roles/audit` exists; the rest is log-only (`audit.*` log channels, ADR-033) | needs a code | NEEDS SR-11 (store + IAM), Plan 04+ |
| Secret API key generate/revoke from the browser | `/keys` (key-authenticated) | — | **Rejected** (RULES §1) |

## 12. Domain: platform market, feedback and pricing (SYS-020, ADMIN under B)
Routes exist and are in use by the admin app: `/system/local-market/**` (stall review, photo review, intent rules, clusters, fees; `platform.localmarket.manage`), `/system/feedback/surveys…`, `/system/feedback/survey-templates…`, `/system/feedback/ideas` (`platform.feedback.surveys.manage`, `platform.feedback.ideas.manage`), `/system/pricing/stores/{storeId}/survey-reward-promotions` (`platform.promotion.manage`). They are listed here for completeness; they stay in admin (ADR-002 = B) and this SAD does not specify them further; under B nothing is built here.

## 13. Journeys (cross-cutting)
1. **Operator sign-in:** open app → OIDC redirect → IAM login → MFA (and device verification if new) → `/auth/callback` → `/iam/me` → if the platform grant list is empty, `/enroll-mfa`; else the home with sections by code.
2. **Step-up write** (role change, MFA reset, client creation, publishable key create): confirm dialog → call → `403 STEP_UP_REQUIRED` → step-up dialog (phone code or TOTP) → retry once with proof → server answer. Cancelling rejects with `StepUpCancelledError` and leaves the form editable. Phone codes are scarce (ADR-029: 2 per 5 minutes, 5 per day per phone): the dialog says so and never auto-retries.
3. **One-time secret** (client credentials, a new publishable key if shown once): show in a dialog with a copy button and an explicit "I stored it" close; never in a query cache, URL, log or toast; the page warns that closing hides it for good.
4. **Failed workflow recovery:** home card "N failed" → run list filtered `failed` → run → resume/cancel with confirm → reload. If the run is stuck again, point to the event outbox screen only if it is hosted (SR-03).
5. **Moderation:** queue → open report with transcript → resolve with an outcome and note; masked contact data is shown as received; the backend audits.

## 14. State and caching
- TanStack Query keys per domain (`createQueryKeys`). Operational lists: `staleTime` 30 s (matches the dashboard `max-age`), refetch on window focus, no polling (user decision 2026-12-04 (follow-up 6)), a visible "Updated at" and a Refresh button.
- Details of audited reads and one-time values are `gcTime: 0` mutations or non-cached.
- URL holds filters, sort and page (`useUrlFilters`); saved list views are the caller's own `/system/ui/views/{entity}` (optional, SYS-016+).
- Nothing persists in browser storage except non-sensitive UI preferences already covered by the backend preference routes.

## 15. Errors
As `RULES.md` §9: status → `kind` → state. Specific mappings: `403` on a platform route for a person with empty grants → the "enroll MFA" state; `409 workflowNotFailed|workflowNotCancelable|alreadyResolved|templatePermission` → explain and reload; `403 STEP_UP_REQUIRED` → step-up; `404` on an IAM-only route before the cutover → `unavailable` state naming the cutover; `429` → say when to retry; `413` (UI defaults over 64 KB) → field error.

## 16. Security
- MFA is enforced by the backend; the UI never treats an empty grant list as a bug.
- Step-up is required on `PLATFORM_ROLE_CHANGE` mutations; the client never stores proofs and never spends one on a no-op.
- No secrets in the bundle or storage; tokens in memory; `sk_…` refused.
- Personal data: shown as masked by the backend; no client unmasking; reads that the backend audits are behind an explicit click.
- Every operator write is recorded by the backend (`NOTICE audit.*`); the UI shows the request reference (`X-Request-Id`) on errors and success toasts of writes to ease audit lookup.
- Delivery: nginx static, security headers (CSP without inline scripts, `frame-ancestors 'none'`, referrer policy) in SYS-033; no backend address in nginx.

## 17. Performance budgets (targets, measured in SYS-005/SYS-034)
- Initial JS (entry + shell + home) ≤ 200 kB gzip; each lazy route chunk ≤ 80 kB gzip; icon font cached once.
- First contentful paint ≤ 2 s on a mid-range laptop over a fast connection; route change to interactive ≤ 300 ms with warm cache.
- A list page issues one request per view change; no waterfall of more than two sequential requests on any screen.
- No layout shift from late data (skeleton states reserve space); no sideways scroll at 360 px width.

## 18. Register: screens that need a backend request (SYSTEM-REQ)
No request file has been written yet: each is written as the first step of the task that needs it, after the user selects that task (`RULES.md` §7).

| ID | Target | Need | Needed by | Phase |
| --- | --- | --- | --- | --- |
| SR-01 | IAM | Register the system web app browser client (client id, redirect URIs, post-logout URIs, scopes) and answer the token-audience question (ADR-001 D4) | SYS-007 live sign-in | 2 |
| SR-02 | IAM | Confirm the operator MFA enrollment page URL | SYS-010 | 2 (answered; RESOLVED 2026-12-04: option 3, this app builds the screen, user decision 2026-12-04 (I1); built as SYS-045) |
| SR-03 | Store | List and requeue dead/pending outbox events (route, permission, audit) | SYS-018 | 3. ANSWERED 2026-12-04 (store run 39, ADR-090): `input/STORE-ANSWER-2026-12-04-event-outbox-operator-routes.md`; permission split and no-step-up CONFIRMED by user decision 2026-12-04 (S9) |
| SR-04 | Store | Run step timeline (redacted) | SYS-012 extension | not planned |
| SR-05 | IAM | Identity lookup by email/phone/id with MFA status (masked) | SYS-024 | 4 |
| SR-06 | Store | Notification template/test routes | none | not planned |
| SR-07 | Store | List zones/entities that have a system default UI configuration | SYS-016 | 3. ANSWERED 2026-12-04 (store run 41, ADR-092): `input/STORE-ANSWER-2026-12-04-ui-default-configurations-list.md`; `GET /system/ui/layouts/defaults`, `GET /system/ui/views/defaults` (`platform.ui.defaults.manage`); reserved word `defaults` is a store ASSUMPTION |
| SR-08 | Store | Platform store lookup/list (id, name, kind, status) | SYS-019, SYS-024 | 3. ANSWERED 2026-12-04 (store run 41, ADR-091): `input/STORE-ANSWER-2026-12-04-platform-store-lookup.md`; `GET /system/stores`, permission `platform.api_keys.manage` and `status: active` are store ASSUMPTIONs |
| SR-09 | IAM | Platform staff invites (create, list, revoke) | later | 4+ |
| SR-10 | IAM | Revoke another person's sessions/trusted devices | later | 4+ |
| SR-11 | Store + IAM | Cross-domain audit read model | SYS-025 | 4+ |

The "Phase" column is the plan number. Screens of Plans 01–02 (sign-in, home, access states, the shell) call only existing routes (`/iam/me`, `/system/dashboard/summary`, `/auth/*`); their external dependencies are SR-01 (live sign-in) and SR-02 (enrollment link), written as the first step of SYS-007 and SYS-010 rather than now. Plan 03 adds SR-03, SR-07 and SR-08; Plan 04 adds SR-05, SR-09 to SR-11.

**Session renewal (user decision 2026-12-04 (D1)):** the bearer is renewed silently with a rotating refresh token kept in memory (ADR-001 D7 amendment); a failed renewal ends the session and shows the sign-in page with a message.
