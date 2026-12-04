# Backend contract inventory (SYS-006)

Read-only verification of the routes Plans 01-02 use (SYS-007 to SYS-011) plus the IAM routes SYS-021/SYS-022 will use. Verified 2026-12-03 against the sandbox worktrees of `/mnd-store-api` and `/mnd-iam-api` (branch `sandbox/main`). Paths are relative to `src/main/java/com/mnd/store/modules/` (store) or `src/main/java/com/mnd/iam/` (IAM). A claim without a source is marked "not verified". The backends are the truth: if they change, this file is re-verified, not trusted.

Conventions: the browser calls `/api<path>`; the gateway strips `/api`. Envelope `{ data, meta, errors }`. Gateway column: **today** = reachable before the IAM cutover; **cutover** = only after E20-T02 (user decision 2026-12-03 (decision 25): the gateway routes only `/api/system/iam/**` to mnd-iam-api; every other path keeps going to store-api).

## 1. Routes used by Plans 01-02

| # | Method and path | Owner | Auth / permission | Step-up | Request | Response (`data`) | Errors | Gateway | Source |
|---|---|---|---|---|---|---|---|---|---|
| R1 | `GET /iam/me` | store-api (IAM has the same route, not gateway-routed) | bearer; store: `IAM_AUTHENTICATED` | no | none | `{ authIdentityId, userId, email, phoneVerified, mfaEnabled, platformPermissions: string[], stores: [{storeId, permissions[]}] }`. `userId` and `email` are null without an active staff profile. Platform list is empty without an enabled MFA factor (ADR-036 D6, `dto/CurrentIdentityView.java` javadoc) | 401 | today | store `iam/security/IamSecurityConfiguration.java:88`, `iam/dto/CurrentIdentityView.java:20`; IAM `domain/authentication/api/CurrentIdentityController.java`, `domain/authentication/dto/CurrentIdentityView.java` |
| R2 | `POST /auth/step-up` | store-api (IAM has an identical route, not gateway-routed) | bearer, a person (API keys cannot step up) | issues a challenge | `{ action: StepUpAction, targetRef: string (max 256) }` | `{ challengeId, maskedPhone, expiresAt }` | 400 validation, 401, 403, 429 (ADR-029 limits) | today | store `iam/api/StepUpController.java:35`, `iam/dto/StepUpRequest.java`, `StepUpRequestResponse.java`; IAM `domain/mfa/api/StepUpController.java:30` |
| R3 | `POST /auth/step-up/completion` | as R2 | as R2 | returns the proof | `{ challengeId, code }` | `{ stepUpToken, action, targetRef, method: PHONE_OTP\|TOTP, expiresAt }` (token redacted in logs; single use) | 400, 403 | today | store `StepUpController.java:42`, `StepUpProofResponse.java`; IAM `StepUpController.java:37` |
| R4 | `POST /auth/step-up/totp` | as R2 | as R2 | returns the proof | `{ action, targetRef, code }` | as R3 with `method: TOTP` | 400, 403 | today | store `StepUpController.java:49`; IAM `StepUpController.java:44` |
| R5 | `GET /system/dashboard/summary` | store-api | any signed-in identity; the service decides sections | no | none | `{ generatedAt, workflows?: {failed, running, oldestFailedAt\|null}, notifications?: {failedLast24h, pendingOlderThan1h}, search?: {activeVersionStatus\|null, lastSyncError, lastSyncAt\|null} }`; a section is **omitted** when the code is missing. Header `Cache-Control: private, max-age=30` | 401; 403 when the caller holds none of the three sections' codes | today | store `system/api/DashboardSummaryController.java`, `system/service/DashboardSummaryService.java:67-82`, `system/dto/DashboardSummaryView.java` |
| R6 | `GET /health` | store-api (IAM has the same) | public | no | none | **plain text `ok`**, not an envelope. `/health/liveness` answers `ok` or 503 `unhealthy`; `/health/readiness` answers `ready` or 503 `not ready` (database checked) | 503 | today (public) | store `health/HealthController.java`; IAM `health/HealthController.java` |
| R7 | `GET /health/liveness`, `GET /health/readiness` | store-api | public | no | none | plain text as above | 503 | today | as R6 |
| R8 | `GET /auth/devices`, `DELETE /auth/devices/{deviceId}` | store-api today (`api/DeviceController.java:59-65`); IAM `domain/mfa/api/TrustedDeviceController.java:25-30` | bearer | no | none | list of trusted devices; delete answers `{ revoked: true }` | 401, 404 | today (store); IAM copy not gateway-routed | as listed. Own devices only. Field list of a device view not verified (optional, SYS-010) |

`StepUpAction` values (IAM `domain/mfa/dto/StepUpAction.java`): `ACCOUNT_PHONE_CHANGE`, `STORE_SETTINGS_CHANGE`, `PAYMENT_METHOD_CHANGE`, `PLATFORM_ROLE_CHANGE`, `PAYMENT_REFUND`, `IDENTITY_LINK`. This app uses `PLATFORM_ROLE_CHANGE` only (MFA reset target `mfa-reset:<identityId>`; role changes `roleId:userId`).

### Sign-in (OIDC, IAM issuer)
- IAM is the authorization server: authorization code + PKCE via `/oauth2/authorize` (spring authorization server; ADR-004). The **MFA step and the new-device step are pages of the issuer** (`GET/POST /login/mfa`, `/login/device`, `/login/device/send`; `domain/authentication/config/MfaStepGateFilter.java:31,36`, `domain/authentication/api/MfaStepController.java:47-52`, `DeviceStepController.java:50-79`), run before the authorization code is issued. The SPA never sees an MFA challenge token.
- Claims (IAM ADR-004 D3): `amr = ["fed","otp"]` and `acr = urn:mnd:iam:acr:mfa` after the step. `platform_permissions` are non-empty only for a session with `otp` in `amr` (D4). A factor enrolled after sign-in does not turn platform codes on until the person signs in again (refresh keeps the original session factor).
- Audience: person tokens carry `aud = [<client id>, "store-api"]` when `IAM_ACCESS_TOKEN_EXTRA_AUDIENCES=store-api` (IAM ADR-008 D1-D3, `/mnd-iam-api/.rules/adr/008-access-token-extra-audiences.md`). ID tokens keep the client id only (D4).
- Issuer URL, client registration, redirect URIs and scopes for this app: not registered yet; this is SR-01 (written by SYS-007).
- **The store-api `/auth/login`, `/auth/mfa` and `/auth/device-verification` routes (challenge-token flow, `iam/security/IamSecurityConfiguration.java:75-84`) are the pre-cutover store flow. They are NOT used by this app** (RULES.md §9: OIDC code + PKCE against the IAM issuer).

### Error vocabulary
- IAM `common/api/ApiErrorCode.java`: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `DOMAIN_CONFLICT`, `STEP_UP_REQUIRED`, `SERVICE_UNAVAILABLE`, `INTERNAL_ERROR`. `STEP_UP_REQUIRED` is a 403 whose `errors[].code` is that value (`common/exception/ForbiddenException.java:16`).
- store-api answers `UNAUTHORIZED`/`FORBIDDEN` codes for 401/403 only after its switch `STORE_API_ERRORS_AUTH_CODES_ENABLED` (store task E20-T10); before that those statuses carry `VALIDATION_ERROR`. Branch on status first (RULES.md §9).

## 2. IAM routes for SYS-021/SYS-022 (cutover-gated, shapes recorded here, verified again by those tasks)

| Method and path | Permission | Step-up | Request | Response | Source |
|---|---|---|---|---|---|
| `POST /system/iam/identities/{identityId}/mfa-reset` | `platform.iam.mfa.reset` | `PLATFORM_ROLE_CHANGE`, target `mfa-reset:<identityId>` | none | `204` | IAM `domain/mfa/api/MfaResetController.java:28`; `MfaResetContract.java:32`; `MfaResetService.java:86` |
| `POST /system/iam/clients/service` | `platform.iam.clients.manage` | yes (target per `MachineClientAdministrationContract#stepUpTarget`, not verified here) | `{ clientId, scopes[] }` (scopes required) | `201`, `{ clientId, clientSecret }` (secret shown once) | IAM `domain/sso/api/MachineClientAdministrationController.java:35` |
| `POST /system/iam/clients/pos` | same | yes | `{ clientId, storeId }` | `201`, `{ clientId, clientSecret }` | same file `:45` |
| `POST /system/iam/clients/mini-app` | same | yes | `{ clientId }` | `201`, `{ clientId }` (no secret) | same file `:54` |
| `POST /system/iam/clients/{clientId}/secret` | same | yes | none | `200`, `{ clientId, clientSecret }` | same file `:64` |
| `GET /system/iam/platform-permissions` | roles `manage` or `grant` (not re-verified) | no | none | catalog `PlatformPermissionView[]` | IAM `domain/rbac/api/PlatformPermissionController.java` |
| Platform roles routes | see SAD §11 | `PLATFORM_ROLE_CHANGE` | | | IAM `domain/rbac/api/PlatformRoleController.java:33-83` (admin app hosts these) |

Gateway: all of §2 is **cutover** (`/api/system/iam/**`).
MFA self-enrollment routes exist in IAM (`POST /auth/mfa/enrollment`, `/auth/mfa/enrollment/confirmation`, `/auth/mfa/recovery-codes/rotation`, bearer token, `domain/mfa/api/MfaEnrollmentController.java:23-44`) but are not under `/system/iam/**`, so they are **not reachable through the planned gateway rule**. They are APIs, not an operator page: an enrollment URL for operators is still unresolved (SR-02).

## 3. Resolution of the SAD "verify" markers

| Marker | Resolution |
|---|---|
| `/health` shape (SAD §2 row, §9) | Plain text `ok`, no envelope, no component detail. Liveness/readiness exist as separate routes. It is **liveness only**: SYS-017 becomes a status chip in the shell footer, not a page (readiness could add a database signal). The shared client unwraps envelopes, so the chip needs a raw text read (a small `api.get` option or a dedicated `fetch`-free helper in `common/api`): decide in SYS-009/SYS-017. |
| Dashboard `workflows` section permission after follow-up 5 (SAD §4) | `workflows` is returned for `platform.workflows.operate` **or** `platform.workflows.read` (`DashboardSummaryService.java:68-69`). The SAD §4 text that says `operate` only is out of date. |
| Step-up route ownership (SAD §3) | `/auth/step-up*` exist in both backends. Through the gateway `/api/auth/**` keeps reaching store-api before and after the cutover (decision 25 routes only `/api/system/iam/**`). Open point C-1 below. |
| MFA challenge and device verification rows (SAD §2, §3, journey 13.1) | Not SPA routes. For the OIDC flow both steps are issuer pages (ADR-004). `/auth/mfa` and `/auth/device` in the SAD route map should not be built as challenge-token screens. ASSUMPTION recorded in the ledger. |
| Client provisioning response shapes (brief) | Recorded in §2; SYS-022 verifies again. |

## 3b. Publishable keys (SYS-019, verified in /mnd-store-api `PublishableKeyStaffController`, 2026-12-04)
| Route | Body / answer | Notes |
| --- | --- | --- |
| `GET /stores/{storeId}/publishable-keys` | `[{ id, redacted, title, createdBy, createdAt, lastUsedAt, revokedAt, salesChannelIds[] }]` | never a token |
| `POST /stores/{storeId}/publishable-keys` | `{ title (<=255), salesChannelIds (<=20) }` -> same plus `token` ONCE | step-up `STORE_SETTINGS_CHANGE`, target = store id |
| `PATCH .../{keyId}` | `{ addSalesChannelIds, removeSalesChannelIds }` (<=20 each, one non-empty, none in both) | revoked key can only lose links (409/422); same step-up |
| `DELETE .../{keyId}` | key with `revokedAt` | same step-up |
Permission `platform.api_keys.manage` (MFA) on any store. No route lists stores or sales channels, so both are typed (SR-08 would add a picker).

## 4. Contradictions and candidate SYSTEM-REQ Clarifications (not written)
- **C-1 (IAM + store):** after the cutover store-api's `StepUpService.consume` delegates to IAM `POST /system/step-up/consume` (store E20-T07, switch `store.iam.remote-step-up.enabled`), which only works for proofs that IAM minted. The gateway still sends `/api/auth/step-up*` to store-api, which mints proofs in its own table. Who mints the proof the browser spends on `/api/system/iam/**` (consumed by IAM itself) and on store routes, once both switches are on? Needed before SYS-010 goes live and before SYS-021.
- **C-2 (SAD vs source):** SAD §4 says the dashboard `workflows` section needs `operate` (fixed here, see §3).
- **C-3 (IAM):** enrollment of a first MFA factor for an operator has no gateway-reachable route and no documented page (SR-02, to be written by SYS-010).
