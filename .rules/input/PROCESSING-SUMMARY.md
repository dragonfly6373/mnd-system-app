# Processing Summary: `system-webapp` architecture draft

- **Input:** [`CONTEXT-DRAFT.md`](./CONTEXT-DRAFT.md), the ~990-line draft that was the repository's `CONTEXT.md` at baseline `c436cd8`. Kept verbatim (byte-identical blob).
- **Processed:** setup run 1, 2026-12-03. Session clock 2026-12-03; the newest decision file read is dated 2026-12-04.
- **Method:** every section was sorted into **Adopted**, **Adopted with changes**, **Deferred**, or **Rejected**, and every claim about the backend was checked against the real sources: `/mnd-store-api/.rules/specs/02-9_SAD_System_Management.md` §13–§14, store controllers under `/mnd-store-api/src/main/java/**/api/` and `**/security/`, IAM controllers under `/mnd-iam-api/src/main/java/com/mnd/iam/domain/**/api/`, the `PlatformPermission` enums of both backends, and the decision files in `/contracts/`.
- **Draft status:** the draft itself says "proposed". Its own examples (TypeScript, Tailwind, `/api/v1/sys/*`, role names) do not match the repository (JavaScript, SCSS, scaffold copied from admin) or the backends. It is an input, not a contract.

## 1. Verdict on the global claims

| Draft claim | Check against reality | Verdict |
| --- | --- | --- |
| API root `/api/v1/sys/*` (§1.1, §7) | No route has this prefix. Real platform routes are `/system/...` in the backends; the gateway exposes them under the one base `/api` (`/api/system/...`). IAM routes `/system/iam/**` and `/auth/**` reach mnd-iam-api through the gateway after the cutover (user decision 2026-12-03 (decision 25)). | **Rejected**, replaced by `/api` + `/system/...`. |
| React 18+ | The scaffold is React 19 and the admin app (same governance) is React 19 + Vite. | **Changed** to React 19 (ADR-001). |
| React Router v6, data routers | Admin uses `react-router` 7.18.5. | **Changed** to `react-router` 7 (ADR-001). |
| Tailwind CSS and CSS-in-JS tokens | Conflicts with admin ADR-001 (no CSS/UI frameworks, accepted by the user 2026-11-17) and RULES §6 (shared SCSS + design-sync). | **Rejected**. |
| TypeScript (`/src/types/api.ts`, `.tsx`) | The scaffold and admin are JavaScript; admin RULES §8 (no TypeScript for now). | **Rejected** for now (revisit only with an OpenAPI artifact; none exists). |
| Zustand for auth/session with `persist` to `sessionStorage` | Admin keeps tokens in memory only (RULES §9). A persisted bearer token is a theft target (XSS, shared browser) on a MFA-protected platform surface. | **Rejected**; session store in memory (`iam` feature). |
| Axios client with interceptors | Admin ships a shared `fetch` client with envelope unwrapping, `ApiRequestError`, step-up and 401 handling. | **Rejected**; copy the admin client (ADR-001). |
| Roles `SUPER_ADMIN` / `SYSTEM_OPERATOR` (route guards, §1.2, §4.2, §6) | No such roles in the contract. The backend authorizes by `platform.*` permission codes (store ADR-036, `PlatformPermission`, 21 codes in store-api and 23 in mnd-iam-api), effective only with MFA. | **Rejected**; permission codes. |
| Secret keys / `X-System-Api-Key` header for privileged calls | Platform routes require a signed-in staff identity; API keys get `403` (SAD §13.2, §13.3). Admin's client refuses `sk_…` secrets. | **Rejected**. |
| `/auth/login` issues the JWT; partial JWT `mfa_pending` | Store-api still has `/auth/login` (public) and an `MFA_PENDING` challenge authority; sign-in is OIDC (code + PKCE) against IAM, with the ID token exchanged as in admin TASK-004. After the cutover the issuer is IAM. | **Adopted with changes** (flow owned by `iam`; verified in SYS-007). |
| Envelope `data`/`meta`/`errors` with `cursor` | Matches `ApiResponse`/`PaginationMetadata` (`total`, `page`, `limit`, `cursor`). Errors carry `code`, `message`, and a stable `reason`. Pages count from 0. | **Adopted** (plus `reason`). |
| "DTOs only, no raw JPA at the gateway" | A backend rule, true; not a client concern. | **Adopted** as background. |

## 2. Section-by-section

Legend: A = adopted, AC = adopted with changes, D = deferred, R = rejected.

| Draft section | Verdict | Reason and where it lands |
| --- | --- | --- |
| Intro, §1.1 SPA blueprint (audience: system operators, security administrators, IT) | A | Becomes the charter's core goal (RULES §1). |
| §1.1 stack table | AC | React 19, `react-router` 7, TanStack Query 5, no Zustand, no Tailwind. See §1 above and ADR-001. |
| §1.1 gateway interface + `ApiMeta`/`ApiError` types | AC | Envelope kept; root path and TypeScript dropped. Lands in RULES §9 and the SAD §"Contract conventions". |
| §1.2 JWT & secret-key handling | R | Secret keys rejected; JWT/OIDC part → AC (see §1 above). |
| §1.2 partial-JWT and MFA enforcement | AC | MFA state is handled by the sign-in flow in `iam`; route guards use permission codes that are empty without MFA, and the shell explains "enroll MFA". SAD §Security. |
| §1.2 Super-admin RBAC rule (mutations for `SUPER_ADMIN`, reads for operators) | R | Replaced by per-code gating. The useful idea (read versus operate) is real and already in the backend: `platform.workflows.read` versus `operate` (user decision 2026-12-04 (follow-up 5)). |
| Auth state machine (3 states) and `useAuthStore` | AC | States kept as a concept (unauthenticated, MFA pending, device pending, authenticated); in-memory session store from the admin `iam` feature; no `persist`, no Zustand. |
| §2.1 feature-sliced directory blueprint | AC | Feature slicing adopted; layout, aliases (`@app`, `@common`, `@features`), `.jsx`, `index.js` public API and lint enforcement follow admin RULES §8. Draft feature names `iam`, `workflows`, `indexing-migrations`, `global-settings` map to `iam`, `system`, `security` (see RULES §8). `src/services`, `src/store`, `src/types` are not created. |
| §3.1 query key factory | AC | `createQueryKeys('<domain>')` from the admin client. |
| §3.1 `useWorkflowRetry` | AC | The route is `POST /system/workflows/{workflowId}/{transactionId}/{runId}/resume` (renamed from `retry`, no alias, user decision 2026-12-04 (follow-up 1)); the run is addressed by three segments, not one `{id}`; `platform.workflows.operate`; `409 workflowNotFailed`; the confirm dialog says cancel does not compensate. |
| §3.1 `useSagaTrace` (dynamic polling until the saga ends) | D | Polling is not the policy: refetch on focus only (user decision 2026-12-04 (follow-up 6)). A saga step trace is also impossible today: the view has `lastStep`, `lastStepStatus`, `checkpointCount` only, never context or step data. A step timeline needs a `SYSTEM-REQ` and a security review. |
| §3.1 `useSearchIndexSync` (monitor + re-index trigger) | AC | Monitor adopted over `GET /system/search-indexes` (`platform.search.read`). The re-index trigger is **not built** in the backend (SAD §13.3 "Proposals, not built"): deferred, needs `SYSTEM-REQ`. |
| §3.2 API client | AC | Behaviors adopted (envelope unwrap, interceptor-like request id, error mapping, 401 handling); implementation replaced by the admin fetch client (SYS-004). Timeout value is a SYS-004 decision. |
| §4.1 route tree with lazy loading | AC | Lazy routes adopted; routes are declared in one route table with permission rules, not `RequireRole` wrappers; no `/admin` prefix (the whole app is the console); paths in SAD §Route map. |
| §4.2 `RequireAuth`, `RequireMfa` | AC | Folded into the route-table access model and the `iam` feature (session + permissions). |
| §4.2 `RequireRole` | R | Roles are not a contract; permission codes. |
| §5 layouts (`AuthLayout`, `AdminConsoleLayout`, top bar, side nav, breadcrumbs, alert banners) | AC | Adopted as the shell (SYS-009) with admin's page-chrome rules (the shell owns `h1`, breadcrumbs, title). "Global operational search", "failure counter badges" in the nav: deferred until the dashboard summary route proves useful (it exists: `GET /system/dashboard/summary`). |
| §5 status footer pinging `/health`, Flyway version via `script_migrations` | D | `/health` is public (`HealthController`), so a footer ping needs no permission, but its response shape is not documented here: confirm in SYS-006 before use. The Flyway version has no route (D). |
| §5.2 `DrawerLayoutShell` for raw execution logs and payloads | R (payloads) / A (drawer) | The generic Drawer widget is adopted. Raw JSON payloads and stack traces are never returned by the backend (redacted projection; "no secrets, tokens, or unmasked personal data") and must not be requested casually. |
| §6.1.1 User management `/admin/iam/users` (`GET/POST/PATCH /iam/users`, disable account) | D | **No route**: IAM has no identity directory or list; platform roles are assigned by typing the user id (user confirmation 2026-12-04 (G)). Needs `SYSTEM-REQ` (IAM). |
| §6.1.2 RBAC roles (`PUT /iam/roles`, role matrix) | AC | Real routes: `GET /system/iam/platform-roles`, `POST/DELETE …/{roleId}/assignments`, `POST/DELETE …/{roleId}/permissions`, `GET …/audit`, `GET /system/iam/platform-permissions`; `platform.roles.grant` / `manage`, step-up proof (`PLATFORM_ROLE_CHANGE`). Roles are not created/deleted via the API; template permissions cannot be removed. **Already built in `mnd-admin-webapp` (TASK-032)**: depends on ADR-002. |
| §6.1.3 MFA panel (`DELETE /iam/mfa/factors/{id}`) | AC | Real route: `POST /system/iam/identities/{identityId}/mfa-reset` (204, `platform.iam.mfa.reset`, step-up proof bound to `mfa-reset:<id>`, actor ≠ target, `409` when no enabled factor). Metrics cards and a factor table have **no route** (needs `SYSTEM-REQ`). Gateway route live only after the cutover (decision 25). Admin TASK-035 is the same feature, blocked, not started. |
| §6.1.4 Invites (`/iam/invites` list/dispatch/revoke) | D | `/invites` exists but is store-scoped invite create/accept (IAM `InviteController`, store `InviteController`); there is no platform invite list or revoke. Needs `SYSTEM-REQ` (IAM). |
| §6.1.5 API keys (`/iam/keys` generate/revoke) | AC / R | A browser must never mint or hold secret keys: generating a **secret** key is rejected (RULES §1). The real platform surface is the publishable keys of any store, `/stores/{storeId}/publishable-keys` (list/get/create/patch/delete) with `platform.api_keys.manage`: adopted as a candidate (SYS-019; verify the exact guard in SYS-006). |
| §6.2.1 Workflow dashboard (statuses PENDING/RUNNING/COMPLETED/FAILED, polling) | AC | Real states: `not_started`, `invoking`, `waiting_to_compensate`, `compensating`, `done`, `reverted`, `failed` (default filter `failed`); `GET /system/workflows` (`platform.workflows.read` or `operate`); refetch on focus. **Already built in admin (TASK-013)**: ADR-002. |
| §6.2.2 Saga trace visualizer | D | See `useSagaTrace` above; only the run detail `GET /system/workflows/{workflowId}/{transactionId}/{runId}` (last step, checkpoint count, retention) is real. |
| §6.2.3 Execution logs drawer (raw JSON, stack traces, step timing) | R | Not available and deliberately redacted by the backend. |
| §6.3.1 Search index sync (`GET/POST /sys/search/sync`) | AC | `GET /system/search-indexes` only (versions, status, newest sync, masked error). `POST` full sync: not built (D). **Already built in admin**: ADR-002. |
| §6.3.2 Flyway migrations (`script_migrations`, checksums) | D | No route and a schema-history dump is deployment-tooling territory, not an operator screen. Recommend not building; reopen only with an explicit user need and a `SYSTEM-REQ`. |
| §6.4.1 Payment gateway providers and blockchain parameters (`/sys/settings/payment-providers`) | D | No platform route; payment provider configuration and the deposit-address views belong to the payment module and the admin payment screens (admin TASK-012). Needs `SYSTEM-REQ` and a security review before any write UI. |
| §6.4.2 Notification routes, template editor, test event trigger | AC | Real and read-only: `GET /system/notifications` (delivery log) and `GET /system/notifications/providers` (`platform.notifications.read`). Template editing and test triggers do not exist; the "retry a failed notification" route is a proposal, not built (SAD §13.3). **Log already built in admin**: ADR-002. |
| §6.4.3 Tax providers and regional overrides | D | No platform route. Store tax/region configuration is store-scoped admin territory (`/regions`). Needs `SYSTEM-REQ` if wanted. |
| §7.1 SPA view ↔ endpoint ↔ tables matrix | R | Superseded by the SAD's verified mapping (`specs/02-1_SAD_System_Webapp.md`). The table-name column is backend-internal and must not drive the client. |

## 3. Things the draft misses that the backend has

These real platform routes have no section in the draft. Each is in the SAD:
`GET /system/dashboard/summary` (permission-based sections), `GET/POST /system/chat-reports…` (`platform.chat.moderate`, user decision 2026-12-04 (follow-up 8)), `/system/ui/layouts|views/{…}` and their `/default` writers (`platform.ui.defaults.manage`), `/system/local-market/**` (`platform.localmarket.manage`), `/system/feedback/**` (surveys, templates, ideas), `/system/pricing/stores/{storeId}/survey-reward-promotions`, `POST /system/iam/clients/{service|pos|mini-app}` and `…/{clientId}/secret` (`platform.iam.clients.manage`, secret shown once; user decision 2026-12-03 (Q20)), and `/auth/step-up*` for proofs.

## 4. Outcome

- `CONTEXT.md` (root) is rewritten as a short session entry point.
- Decisions: [ADR-001](../adr/ADR-001-system-webapp-architecture.md), [ADR-002](../adr/ADR-002-scope-split-with-admin-webapp.md) (open).
- The screen map and the "needs SYSTEM-REQ" list: [`specs/02-1_SAD_System_Webapp.md`](../specs/02-1_SAD_System_Webapp.md).

## 5. Intake, run 16 (2026-12-05)

- Copied `SYSTEM-DECISION-2026-12-05-pending-batch-answers.md` (user, pending question batch) to `input/`; the original stays in `/contracts/system-notes/`.
- Items for this app: 9 (POS clients stay out of SYS-022: CONFIRMED), 10 (MFA reset asks for the typed IAM identity id `sub` until SR-05: CONFIRMED), 8 (information: browser-client self-registration stays in IAM configuration only; SYS-022 has no self-registration option).
- Markers replaced with "confirmed by user decision 2026-12-05 (batch)": SYS-022 ledger (POS) and SYS-021 ledger (identity id). Backlog proposals stay proposals: IAM client list route, POS registration, SYS-024 after SR-05.
- Other items of the batch concern IAM, notification, admin, store and market; no action here. Docs only, no tests run (full suite: not run, scoped per testing plan).

## 6. Intake, run 17 (2026-12-05)

- Copied `SYSTEM-DECISION-2026-12-05-stack-apply-adr103-lifetimes.md` (user) to `input/`; the original stays in `/contracts/system-notes/`.
- Items for this app: 9/11 (CORRECTION of batch item 11: `system-web` KEEPS silent renewal with refresh tokens, decision D1 of 2026-12-04, `IAM_CLIENTS_BROWSER_1_REFRESH_TOKENS=true`; only `admin-web` gets none). The correction is recorded next to item 11 in the `input/` copy of the batch. No ledger, README, ADR or SAD line says that system-web gets no refresh token (ADR-001 D1 amendment and SAD line 146 already say it renews); nothing else to fix.
- 3 (client id `system-web`): CONFIRMED. 8 (lifetimes idle 8 h / absolute 7 d): CONFIRMED for now; revisit after the rehearsal. Information: the mnd-dev rehearsal layer is applied on the host; system-webapp is served at `https://system.mnd.localhost:8443` with same-origin `/api`, built with `VITE_IAM_ROUTES_LIVE` from `SYSTEM_IAM_ROUTES_LIVE`.
- Markers: no "ASSUMPTION (needs user confirmation)" marker in this repo is about the client id, the lifetimes or the stack layer, so none was replaced. A confirmation note was added to ADR-001 (client registration bullet).
- Markers that remain (unrelated to this decision, still open): ADR-001:3; ADR-002:68,69; tasks/README.md:11,12 (row 1 on line 8 mentions it too); completed tasks SYS-006:33, SYS-008:35,36, SYS-009:35, SYS-010:33, SYS-011:31,32, SYS-016:31,32,46, SYS-017:30,31, SYS-019:37,38,51, SYS-033:33,34,35, SYS-045:33,34,35; specs/shared-code-ledger.md:18. Full list: `grep -rn "ASSUMPTION (needs user confirmation)" .rules`.
- Docs only, no tests run (full suite: not run, scoped per testing plan).
