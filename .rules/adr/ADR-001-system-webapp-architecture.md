# ADR-001: System web app architecture: stack, boundaries, authentication, base URL, permissions, shared code

- **Status:** Accepted by autopilot default (build run 2, 2026-12-03): formal acceptance was not asked; **ASSUMPTION (needs user confirmation)**. D4 (token audience X2) and D6 (copy with provenance) are decided by user decision 2026-12-03 (Q11, ADR-002/shared code). Written as Proposed 2026-12-03 (setup run 1). The stack decisions (D1) restate decisions the user already accepted for the sibling admin app (admin ADR-001, 2026-11-17: no CSS/UI frameworks, self-hosted fonts and icons, custom widgets; admin TASK-002: JavaScript, ESLint boundaries, aliases). Items marked **OPEN** need the user. Accept this ADR with the user's first task selection or earlier on request.
- **Supersedes:** the stack table and structure of the original draft ([`../input/CONTEXT-DRAFT.md`](../input/CONTEXT-DRAFT.md) §1.1, §2, §3.2), see [`../input/PROCESSING-SUMMARY.md`](../input/PROCESSING-SUMMARY.md).
- **Related:** [ADR-002](./ADR-002-scope-split-with-admin-webapp.md) (scope split, Accepted = B), `RULES.md` §1, §6, §8, §9; backend store ADR-036 (platform roles), ADR-029 (step-up), ADR-038 (admin client access), ADR-086 (staff platform read routes); user decision 2026-12-03 (decision 25).

## Context

The repository holds a copied Vite + React 19 starter and a draft that proposed React 18, React Router v6, Zustand, Tailwind, Axios, TypeScript, a `/api/v1/sys/*` root and role-name guards. The sibling admin app already runs a proven stack under the same governance model, has the access/permission model, the API and query clients, the SCSS foundation with design-sync, a widget library and strict stubbed test harnesses. The backends expose the platform surface under `/system/...`, authorize by `platform.*` permission codes that are effective only with MFA, and require step-up proofs for the most sensitive writes.

## Decisions

### D1. Stack (copy the admin stack; no new technology without a reason in a task ledger)
| Layer | Choice | Note |
| --- | --- | --- |
| UI | React 19 + Vite 6, JavaScript/JSX, automatic JSX runtime | draft's React 18 and TypeScript rejected |
| Routing | `react-router` 7, one route table | draft's v6 superseded |
| Server state | TanStack Query 5 (`createQueryClient`, `createQueryKeys`) | adopted |
| Client UI state | React state and context only; no Zustand | server data never lives in a client store; add a store only through an ADR |
| Styling | Custom SCSS (`src/styles/`), shared tokens, design-sync with `.rules/design/output/scss/`, self-hosted Inter and Material Design Icons | no Tailwind, no CSS-in-JS, no UI component library, no CDN |
| Widgets | Our own in `src/common/components/ui/` | admin plan 06 is the blueprint |
| HTTP | The shared `fetch` client (envelope unwrap, `ApiRequestError`, step-up, 401 handling) | Axios rejected |
| Auth | `oidc-client-ts` (authorization code + PKCE) | as admin |
| Tests | Vitest + Testing Library (jsdom), Playwright (stubbed, strict) and a live-stack project | as admin |
| Lint | ESLint flat config, `eslint-plugin-boundaries`, UI-framework import ban | as admin |
| QR code | `qrcode` 1.5.4 (MIT), added 2026-12-04 by user decision (Q1-QR) for the MFA setup screen only; client-side data URL, no service | new dependency |
| Delivery | Static build served by unprivileged nginx on `:8080`, `/healthz`, same-origin `/api` | as admin TASK-021 |

Versions are pinned exactly, starting from the admin `package.json` pins at the time SYS-001 runs, and checked for availability at install time.

### D2. Boundaries
`app → features → common`, features through `index.js` only, every file in a layer, aliases `@app`, `@common`, `@features` from `jsconfig.json` (RULES §8). Feature folders mirror platform domains, not backend packages one-to-one, and are created by the task that fills them.

### D3. One base URL and one token (user decision 2026-12-03 (decision 25), applied here)
The app calls only `/api` (default `VITE_API_BASE_URL`). After the IAM cutover (store E20-T02) the gateway routes `/api/system/iam/**` to mnd-iam-api (path rewrite to `/system/iam/**`). The app has no IAM base URL, no CORS list, no proxy route in store-api. Before the cutover IAM-only routes are behind the `iamRoutesLive()` switch and answer 404 from store-api. The browser never calls the IdP's token endpoint through any path other than the OIDC library's own discovery/token/refresh calls to the issuer.

### D4. Authentication
Same IAM/OIDC as admin: a **public browser client** registered in mnd-iam-api (authorization code + PKCE S256; access token 10 minutes, refresh 8 hours, rotating; scopes `openid profile email`; exact redirect URIs; confirmed by user decision 2026-12-03 (E)), session established as in admin TASK-004/TASK-020 (`/iam/me` for identity and grants), tokens in memory only, device and MFA challenge steps handled by the `iam` feature with an explicit `Authorization` header.
- **Client registration** is an IAM configuration (`IAM_CLIENTS_BROWSER_<n>_*`, runbook `E07-T04_CLIENT_ONBOARDING.md` lists the system web app's settings as *unknown*). Needs a `SYSTEM-REQ` to mnd-iam-api (brief SYS-007). Client id `system-web` confirmed by user decision 2026-12-05 (stack/ADR-103); refresh-token lifetimes idle 8 h / absolute 7 d confirmed for now (revisit after the rehearsal); `system-web` keeps refresh tokens (`IAM_CLIENTS_BROWSER_1_REFRESH_TOKENS=true`), only `admin-web` gets none.
- **Decided: token audience X2 (user decision 2026-12-03 (Q11)).** store-api accepts exactly one audience (`STORE_IAM_AUDIENCE`), and IAM puts the issuing client's id in `aud` (IAM note 2026-12-04, run 15). The admin client already occupies it, so a system-webapp client gets `401` from store-api. Options: **X1** reuse the admin client id with this app's own redirect URI (no backend change, but the two apps become indistinguishable to IAM and cannot be revoked or audited apart); **X2** IAM adds the fixed resource audience `store-api` to every person token (`iam.sso.access-token-extra-audiences`), store sets `STORE_IAM_AUDIENCE=store-api` (IAM's own proposal, smallest change, not built, needs user confirmation); **X3** store-api accepts a list of audiences (a store change, not decided). **Decision: X2.** IAM builds `iam.sso.access-token-extra-audiences` (default empty) so person access tokens carry `store-api` next to the issuing client id; store sets `STORE_IAM_AUDIENCE=store-api`. This app uses its own OIDC client; no client-id sharing (X1 and X3 rejected). Phase 1 and 2 work with stubbed backends, so this blocks only live sign-in, not the foundation.
- Session expiry, sign-out and the `UNAUTHORIZED`/`FORBIDDEN` code switch follow the admin conventions (branch on HTTP status).

### D5. Permissions
The admin access model is copied: grants come from `GET /iam/me`; the route table declares rules with permission codes; `Access.platform(…)` accepts any of the listed codes; `Access.SESSION` needs only a session. There are no store rules and no store context. The test helpers keep one list of the 23 IAM platform codes (store-api has 21; the two extra codes `platform.iam.mfa.reset` and `platform.iam.clients.manage` are served only by IAM routes, so they are inert before the cutover). A person without MFA has an empty platform grant list: the shell shows an "enroll MFA" explanation, not an empty app.

### D6. Shared code with the admin app: copy, with provenance (decided: user decision 2026-12-03 (shared code))
Options:
1. **Copy once and diverge.** Cheapest; drift is invisible.
2. **Copy with provenance (recommended).** Each copied unit (API client, query client, access model, session store, step-up, widgets, SCSS foundation, test harness) is copied by the task that needs it, and recorded in `.rules/specs/shared-code-ledger.md` (path, admin commit if known, what was changed and why). A small read-only script (`npm run drift`, optional, runs only when `/mnd-admin-webapp` is present) lists copied files whose admin twin changed. Fixes found here are reported to the user for the admin app; this repo never edits the sibling.
3. **Private shared package** (workspace, submodule or registry): one source of truth, but it needs a monorepo/registry decision, changes the mature admin app (outside this repository's remit) and couples release cycles of two apps while ADR-002 may still change what each owns.

**Decision: 2 now; revisit option 3 at the end of Plan 02 or when a third consumer appears,** and only with user approval. The ledger is [`../specs/shared-code-ledger.md`](../specs/shared-code-ledger.md). The SCSS tokens and design-sync are the most drift-prone unit, so they are copied first (SYS-003) with the design track as the common reference.

### D7. Reads, writes and refresh
As RULES §9: TanStack Query, refetch on focus and no interval polling (user decision 2026-12-04 (follow-up 6)), server-confirmed writes with confirm dialogs, idempotency/lock rules, step-up through `withStepUp`.

**Amendment (user decision 2026-12-04 (D1), 2026-12-04):** session renewal. `system-web` renews silently with a rotating refresh token (rotation and reuse detection, OAuth 2.1 condition) held IN MEMORY only; this replaces the run-3 assumption "no refresh". An HTTP-only SameSite cookie variant needs a backend-for-frontend, is NOT adopted and would need its own ADR. A reload still starts signed out (the in-memory token does not survive it). IAM confirms rotation and reuse detection for `system-web`.

**Amendment (user decisions 2026-12-04 (D4, D5, D6), file `.rules/input/SYSTEM-DECISION-2026-12-04-iam-me-flag-signout.md`):** (D4) the identity is read from ONE constant: `GET /api/system/iam/me` when `iamRoutesLive()` is true, else `GET /api/iam/me` (store-api, dev without IAM); same body. mnd-admin-webapp keeps `/api/iam/me`. (D5) `VITE_IAM_ROUTES_LIVE` (`iamRoutesLive()`) is wired into the route table for IAM-only routes; a build-time flag is accepted. (D6) full sign-out: revoke the refresh token, drop the user from memory, clear the query cache, redirect to the IAM end-session (`/connect/logout`) with `id_token_hint` and `post_logout_redirect_uri` (app root); the ID token stays in memory only; a failed revocation still redirects. This replaces the run-3/run-6 ASSUMPTION "sign-out client-side only".

### D8. Security posture of the client
No secrets, tokens in memory, no personal data cached beyond what the backend returns for the view (the backend masks and audits), one-time values (client secrets) shown once in a dialog and never stored, CSP and security headers in the nginx site (SYS-033), `Cache-Control` respected for `private` responses.

## Consequences
- Day-one productivity: the foundation is mostly copy-and-adapt of tested admin code, so Plan 01/02 stay small.
- Duplicated maintenance until D6 is revisited; the ledger and drift script bound the risk.
- Live sign-in needs the IAM setting and the client registration (SR-01); stubbed work is unaffected.
- ADR-002 = B: no feature folder for an existing admin screen is ever created here without a recorded user decision.
