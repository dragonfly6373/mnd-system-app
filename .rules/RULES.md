# Project Continuity & Agent Governance: System Web App (`mnd-system-webapp`)

This file is the canonical charter and session-startup contract for this repository. It adapts the governance of the sibling admin app (`/mnd-admin-webapp/.rules/RULES.md`), which is mature and runs under the same model. Where this file is silent, follow the admin file; where this app deliberately differs, an ADR in `.rules/adr/` records why.

## 1. Project Charter
* **Base Directory:** `.rules`
* **Core Goal:** Build the platform operations control plane of the `com.mnd.store` platform: a browser app for system operators, security administrators and IT staff that works the platform-wide (`platform.*`) back-office surface of the backends (`mnd-store-api`, `mnd-iam-api`): workflow and event operations, notification and search health, platform security and IAM administration, audit, and platform configuration. It is a thin, permission-driven client of the real backend contracts. It does not own business rules, money logic or identity data.
* **Position next to the admin app:** `mnd-admin-webapp` is the merchant/store control plane and today also hosts several platform screens. Decided by user decision 2026-12-03 (ADR-002 = B), recorded in [ADR-002](adr/ADR-002-scope-split-with-admin-webapp.md): this app hosts only NEW platform operations (plus admin TASK-035/036 as SYS-021/SYS-022); screens the admin app already ships stay there, and no task may build, move or duplicate one without a recorded user decision.
* **Invariants & Non-Goals:**
  * **Invariants:**
    - **Backend contracts are the truth.** A route, field, permission code or behavior exists only if accepted backend docs (`.rules/backend-api/`, `.rules/iam-api/`) or backend source describe it. Anything else is a `SYSTEM-REQ` (§7), built behind a clearly marked provisional adapter, never as if it existed.
    - **Platform scope only.** Every screen is gated by backend `platform.*` permission codes (never role names). There is no "current store" in this app. A store-scoped admin action is a non-goal.
    - **One base URL, one token** (user decision 2026-12-03 (decision 25)): the app calls the single same-origin base `/api`. After the IAM cutover the gateway routes `/api/system/iam/**` to mnd-iam-api. No second API base URL, no second token audience, no extra CORS origin, no client-side proxy to a backend.
    - **No secrets in the browser.** No secret API keys (`sk_…`), no client secrets, no credentials in `VITE_*` values. Tokens live in memory only (never `localStorage`/`sessionStorage`).
    - **Guards only control rendering.** The backend decides access; every page still handles a 403 and the step-up flow.
    - **Styling goes through the shared SCSS foundation in `src/styles/`** (§6). No Tailwind, no UI component library, no CDN (ADR-001).
    - `.rules/backend-api/` and `.rules/iam-api/` are read-only symlinks into the backend repositories. Requests go to the contract folders only (§7).
    - Never push to a remote. Never touch the sibling repositories (they are read-only references).
  * **Non-Goals:**
    - Merchant/store workflows (catalog, pricing for a store, orders, fulfillment, store settings): they belong to `mnd-admin-webapp`.
    - Business logic, state machines, validation authority or permission evaluation on the client.
    - A shared design system or component package published to a registry (see ADR-001: copy first).
    - Offline mode, mobile apps, public/storefront pages, server-side rendering.
    - TypeScript migration, Tailwind, Redux/Zustand-style global stores for server data, Axios.
* **Ultimate Success Criteria:**
  - A system operator or security administrator can sign in with the platform IdP and MFA, see only the screens their `platform.*` codes allow, and complete the supported operations (inspect and resume/cancel a failed workflow, read notification and search health, administer platform security) with every write confirmed, step-up protected where the backend demands it, and audited by the backend.
  - Every screen maps to a verified backend route; every gap is a tracked `SYSTEM-REQ`; no screen duplicates one in the admin app (ADR-002).
  - `npm run lint`, `npm test`, `npm run build`, and the stubbed Playwright suite pass; the live-stack suite passes on the host; accessibility checks (axe) pass on every screen; no console errors; no sideways scroll at phone width.

### User decisions that bound this app
Quote decisions as `user decision <date> (<id>)`; the source files are under `/contracts/admin-notes/`, `/contracts/backend-requests/processed/`, `/contracts/iam-requests/processed/`.
- 2026-12-03 (ADR-002): scope split = B; MFA reset and client provisioning are hosted here (SYS-021/022). Shared code = copy with provenance (ADR-001 D6, `specs/shared-code-ledger.md`). Token audience = X2 (ADR-001 D4, Q11).
- 2026-12-03 (decision 25): one base URL `/api`, one token; the gateway routes `/api/system/iam/**` to mnd-iam-api after the cutover (store E20-T02). Applied to this app unless a source says otherwise.
- 2026-12-04 (D4, D5, D6): identity read from `/api/system/iam/me` when `iamRoutesLive()`, else `/api/iam/me`; the cutover switch is wired into the route table; sign-out = revoke, clear memory and cache, IAM end-session redirect with `id_token_hint` (ADR-001 D7 amendment).
- 2026-12-04 (I1): SR-02 resolved, option 3: this app builds the operator MFA setup screen (SYS-045) on IAM's `/auth/mfa/**` JSON routes, reached as `/api/auth/mfa/**` once the gateway routes them (host-side rule).
- 2026-12-04 (Q1-QR): QR library approved, Option A: `qrcode` (npm, MIT) for this app only, pinned, rendered client-side into `QrSlot`, no network, the `otpauth://` URI never leaves the browser (`input/SYSTEM-DECISION-2026-12-04-qr-library-approved.md`, SYS-045).
- 2026-12-04 (follow-up 5): `platform.workflows.read` (list/detail/dashboard) versus `platform.workflows.operate` (resume/cancel).
- 2026-12-04 (follow-up 8): the chat moderation UI was built in `mnd-admin-webapp` "avoiding delivery blocks for `mnd-system-webapp`".
- 2026-12-03 (F): platform role management UI (TASK-032) is built in `mnd-admin-webapp`.
- 2026-12-03 (Q18, Q20, Q21): MFA reset fallback (`platform.iam.mfa.reset`), client credentials only through a restricted platform route with step-up (`platform.iam.clients.manage`), `platform.workflows.operate` for stalled workflow operations.
- Open decisions are listed in [`tasks/README.md`](tasks/README.md) §"Open user decisions".

## 2. External Referenced Resources & Local Paths
- `.rules/backend-api/` → symlink to `../../mnd-store-api/.rules` (resolves to `/mnd-store-api/.rules/`). Store-api charter, ADRs, SADs, tasks. **Read-only.**
- `.rules/iam-api/` → symlink to `../../mnd-iam-api/.rules` (resolves to `/mnd-iam-api/.rules/`). IAM charter, ADRs, SADs, runbooks. **Read-only.**
- Backend source (read-only, to verify a contract): `/mnd-store-api/src/`, `/mnd-iam-api/src/`.
- Sibling admin app (read-only reference for conventions and code to copy from): `/mnd-admin-webapp/`.
- Contract folders (the only places this project writes outside the repository):
  - `/contracts/backend-requests/` for store-api requests (`processed/` holds answered ones; do not edit it).
  - `/contracts/iam-requests/` for mnd-iam-api requests.
  - `/contracts/admin-notes/` holds user decisions and notes addressed to clients (read-only for us).
- `.rules/local.env`: gitignored machine-local values (live-test credentials). Never commit, never log.

## 3. Source-Verified Repository Structure
State after SYS-001 (build run 2, 2026-12-03): a governed Vite + React scaffold; no feature is built.

| Item | State |
| --- | --- |
| `package.json` | name `mnd-system-webapp`; scripts `dev`, `build`, `preview`, `lint`, `test`, `test:watch`, `test:e2e`; exact pins (react 19.3.1, vite 6.4.5, vitest 5.1.0, eslint 10.15.0, Playwright 1.65.1, Testing Library). Also `qrcode` 1.5.4 (runtime, MIT; user decision 2026-12-04 (Q1-QR); loaded on demand by `QrSlot`, renders the `otpauth://` URI into a data URL in the browser, never a network call; it brings `dijkstrajs`, `pngjs`, `yargs` transitively) and `eslint-plugin-boundaries` 7.4.4 and `eslint-import-resolver-typescript` 4.4.5 (SYS-002). `sass` 1.106.1 (SYS-003). `@tanstack/react-query` 5.107.1 (SYS-004), `axe-core` 4.14.0 (SYS-005). No router or OIDC dependency yet (SYS-007, SYS-009). |
| `src/common/` | `api/` (http client, `ApiRequestError`, `ApiClientProvider`), `query/` (query client, `createQueryKeys`), `config/env.js` (`readApiConfig`, `readOidcConfig`, `iamRoutesLive`), `utils/` (`form-errors`, `date-range`, `format`), all with tests (SYS-004). |
| `src/` | `main.jsx`, `app/` (App, providers, services, routes, shell layout, home page, test helper), `common/` (clients, widgets, feedback, notifications, hooks), `features/iam/` (session, sign-in, access model, guards), `features/system/` (platform operations screens; the home summary so far), `styles/`. Smoke test in `tests/app.smoke.test.jsx`. |
| `.rules/design/` | copies of the admin's static design plans 01–03 and README (status line says "plans only"). No `output/` track yet. |
| `.rules/input/` | the unprocessed architecture draft and its processing summary (stage 2 of the setup run). |
| `README.md` | what the app is, the commands, pointer to `CONTEXT.md`. |
| Tooling | `vite.config.js` (aliases from `jsconfig.json`, `/api` dev proxy to `API_PROXY_TARGET`, watcher ignores `.rules/`), `eslint.config.js` (base, boundaries, UI-framework ban; `tests/architecture/` regression test), `playwright.config.js` (port 5299, stubbed backends, traces off), `scripts/bundle-report.mjs`, `.env.example`. Copies are logged in `specs/shared-code-ledger.md`. |

Facts to rely on (verified against backend source, 2026-12-03):
- Real platform routes are `/system/...` in the backends; the browser reaches them as `/api/system/...` through the gateway. The draft's `/api/v1/sys/*` root does not exist.
- Envelope: `{ data, meta, errors }`; lists use `meta: { total, page, limit }` with `page` counting from 0.
- Platform permission codes (`platform.*`) are effective only for an identity with an enabled MFA factor, so the permission list for an identity without MFA is empty. Store-api's `PlatformPermission` has 21 codes; mnd-iam-api's has 23 (adds `platform.iam.mfa.reset`, `platform.iam.clients.manage`).
- A guarded mutation needs a step-up proof (`X-Step-Up-Token`, ADR-029) after a `403 STEP_UP_REQUIRED`.

### Runtime and Security Facts
* **Sign-in (SYS-007):** the bearer is the IAM issuer's **access token** from authorization code + PKCE (`src/features/iam/api/token-sources.js`); the MFA and new-device steps are issuer pages, so the SPA has no challenge screens and no `/auth/login` exchange. The token lives in the session store closure only (`utils/session-store.js`), is never in a snapshot, storage, cookie or URL, and a reload starts signed out. Silent renewal (user decision 2026-12-04 (D1)): a rotating refresh token held in memory only (never storage or cookie), renewed before expiry with one in-flight refresh; a refresh failure returns to sign-in with a message; sign-out (D6) revokes the refresh token, drops the user from memory, clears the query cache and redirects to the issuer's `/connect/logout` with `id_token_hint` (kept in memory in the token source only) and `post_logout_redirect_uri` (`VITE_OIDC_POST_LOGOUT_REDIRECT_URI`, default `<origin>/`); a failed revocation still redirects (`createOidcTokenSource().endSession`). The identity (`GET /iam/me`, or `GET /system/iam/me` when `iamRoutesLive()`, D4; one constant in `current-identity-api.js`) is read with `useCurrentIdentity()` and cleared with the session (`src/app/services.js`).
* **Dev sign-in:** a dev build without `VITE_OIDC_ISSUER`/`VITE_OIDC_CLIENT_ID` shows a paste-an-access-token form; `import.meta.env.DEV` removes it from production and `npm run build` fails (postbuild `scripts/check-dist-dev-adapter.mjs`) if it leaks. Playwright specs sign in through this form (`e2e/sign-in.spec.js`).
* **Shell and routes (SYS-008, SYS-009):** `src/app/routes/route-table.js` is the only route list (admin-hosted screens are not declared; planned own screens are `unavailable` with their tracking id); guards are `RequireSession`, `SignInRoute`, `CallbackRoute`, `RequireAccess` (`features/iam/components/RouteGuards.jsx`); an empty platform grant list is sent to `/enroll-mfa`. The shell (`src/app/layouts/OperationalLayout.jsx`) renders the `h1`, breadcrumbs, `document.title` and navigation from the table; pages never render an `h1`. Tests mount the whole app with `renderApp()` (`src/app/testing/render-app.jsx`) over the strict stub. A test forbids hard-coded in-app links outside the table. Playwright specs sign in through `signInWithDevToken(page)` after opening the wanted page (`e2e/shell.spec.js`).
* **Contract inventory:** `specs/backend-contract-inventory.md` is the verified route list; `/health` is plain text, not an envelope (read with `client.get(path, { text: true })`, no bearer token, SYS-017); the dashboard `workflows` section accepts `platform.workflows.read` or `operate`.

## 4. Continuity File Structure & Operating Protocols
The `.rules/` topology:
- `adr/`: Architectural Decision Records (index in `adr/README.md`). Open decisions are ADRs with status `OPEN`.
- `specs/`: specifications. `specs/02-1_SAD_System_Webapp.md` is the screen/journey/contract map.
- `plans/`: phased plans with task IDs, dependencies and gates (index in `plans/README.md`).
- `tasks/`: `README.md` (master roadmap, open decisions) and the lifecycle folders `backlog/`, `active/`, `completed/`.
- `input/`: unprocessed inputs and their processing summaries (the original architecture draft lives here, verbatim).
- `design/`: static design plans and, later, `design/output/` (the SCSS twin of `src/styles/`, §6).
- `backend-api/`, `iam-api/`: read-only symlinks (§2, §7).
- `local.env`: gitignored.
- `RULES.md`: this file.
- `/CONTEXT.md` (repo root): the short session entry point; it points here.

## 5. Session Bootstrapping & Agent Workflow
Run each work session as a continuity cycle. On startup and resume:

1. **Rebuild context.** Read `CONTEXT.md`, this file, `tasks/README.md`, the relevant plan in `plans/`, the task files, and the applicable `adr/` and `specs/` records. Check `git status` and `git log` before editing so existing work is preserved.
2. **Sort and select work.** Review `tasks/active/` first, then the plan and `tasks/backlog/`. Order candidates by explicit priority, dependencies, gates (ADR-002, IAM cutover, `SYSTEM-REQ`) and readiness. Show the proposed order. If the next task is not already clear, offer a short choice and wait for the user's selection. If exactly one task is clearly active, proceed and say so. **Do not activate a task the user has not chosen.**
3. **Process one task at a time.** Follow the task's scope and acceptance criteria. Update its ledger as work progresses (decisions, blockers, remaining work). Do not silently expand scope; raise conflicts for a focused decision.
4. **Verify before completion.** Run the checks of the done checklist (§8) plus the task's own. Fix what the change broke. If verification is blocked, record the evidence and limitation and keep the task active.
5. **Update task status.** Move the task to `completed/` only after its criteria are met and verification passed.
6. **Update supporting documents** (plans, specs, ADRs) when implementation changes their assumptions. Avoid churn otherwise.
7. **Update this file after each implemented task** when it adds a convention later tasks must follow (an access rule, a shared widget or style, a data/error convention, a test helper). Keep entries short and point to the code that shows the pattern (§3 "Runtime and Security Facts", §8, §9).
8. **Commit locally; never push.** One commit per task on the current branch (see §10). Show the user the message.
9. **Close the cycle.** Summarize what changed, what was verified, blockers; recommend the next task and the smallest useful next action.

An empty `active/` folder is not permission to invent requirements. If nothing is actionable, report that and suggest a next step for the user to approve.

## 6. Styling Rules (Mandatory)
These rules are mandatory for every developer and agent. They are the admin app's rules (same shared token model, copied by decision, ADR-001) with the same enforcement.

### Default stylesheet files
The foundation lives in `src/styles/` (SYS-003: copied from the admin foundation, tokens unchanged).

| File | Owns |
| --- | --- |
| `src/styles/variable.scss` | Design tokens only: CSS custom properties on `:root` (colors, typography, spacing, borders, radii, shadows, layers, widths, motion) and Sass breakpoint variables. |
| `src/styles/layout.scss` | Page structure: shell, sidebar, main, header, page content/header/actions, grids, auth layout, and their breakpoints. |
| `src/styles/style.scss` | The single entry point: loads `variable` and `layout` via `@use`, then reset/base, typography, components, states, utilities. |
| `src/styles/fonts.scss` | `@font-face` for the self-hosted Inter and Material Design Icons fonts. Binaries and licences in `src/styles/fonts/`. |
| `src/styles/icons.scss` | The `.mdi` base and one class per name in `$used`, from the vendored `src/styles/vendor/mdi-icons.scss`. Unknown names fail the build. |

`style.scss` is imported exactly once, in `src/main.jsx`. No component or page imports a stylesheet of its own. The starter `src/style.css` was deleted in SYS-001.

### Rules
1. **Use existing classes first.**
2. **Tokens, not literals.** Colors, spacing, sizes, radii, shadows, z-index and durations come from `var(--…)` tokens. No hardcoded hex/rgb, px/rem spacing or z-index numbers in components. Missing token → add it to `variable.scss`.
3. **New styles go in the right file** (tokens → `variable.scss`; structure → `layout.scss`; components/states/utilities → `style.scss`). No other global stylesheets, per-page `.css`/`.scss`, CSS Modules or CSS-in-JS.
4. **No inline styles** except a runtime-computed value that still references a token where one applies.
5. **Sass modules:** `@use`/`@forward`, never `@import`. Media queries use the Sass breakpoint variables.
6. **Naming:** semantic kebab-case classes; modifiers with `--`. No hashes.
7. **Accessibility is part of the style:** keep the shared `:focus-visible` ring, reduced-motion support and non-color-only state indicators.
8. **Stay in sync with the design track.** `src/styles/` and `.rules/design/output/scss/` must be identical (only `variable(s).scss`/`style(s).scss` file names differ). `tests/styles/design-sync.test.js` enforces it. After any change under `src/styles/` (a new icon name counts): `npm run design:build`, copy each changed file to `.rules/design/output/scss/`, run `npx vitest run tests/styles/design-sync.test.js` before committing.
9. **No CSS or UI frameworks, no CDNs (ADR-001).** No Tailwind (the draft's choice is rejected), no component library; `npm run lint` rejects their imports. Fonts and icons are self-hosted.
10. **Icons:** only the MDI webfont via `<Icon name>`; add a new name to `$used` in `icons.scss`. Icon-only controls need a text label.

### Review checklist
A UI change is complete only when it adds no stylesheet outside `src/styles/`, no inline visual styles, every value is a token, and `npm run build` has no Sass errors or deprecation warnings.

### UI language
Follow the admin app's convention: operator-facing text is plain English (`<html lang="en">`), kept in per-feature copy modules (`utils/*-copy.js`) rather than scattered in JSX, so a later translation is a data change. Copy states what happened, which record, and the safe next step; it never promises what the backend does not guarantee. Code, comments, docs and commit messages are English. Any other UI language is a user decision recorded in an ADR.

## 7. Backend API Documentation (Read-Only) and Requests
`.rules/backend-api/` and `.rules/iam-api/` are symlinks into the backend repositories. Anything written through them lands in those repositories.

### What is in them
| Path | Use it for |
| --- | --- |
| `RULES.md` | Backend charter, module boundaries, conventions. |
| `adr/` (`INDEX.md`, `QUICK-REFERENCE.md` in store-api) | Accepted architecture decisions. |
| `specs/` (store-api) / `docs/` (IAM) | SADs, runbooks, processing summaries. Store `specs/02-9_SAD_System_Management.md` §13–§14 is the platform staff API reference. |
| `plans/`, `tasks/` | Roadmap and implementation status: whether an endpoint is built or only planned. |
| `examples/` | Reference payloads. |
| `input/` | Backend-side inbox. **Do not write here** (see below). |

### Read-only rule
1. Do not create, edit, rename, move or delete anything under `.rules/backend-api/` or `.rules/iam-api/`.
2. If backend docs look wrong, incomplete or contradict observed behavior, do not fix them; write a `SYSTEM-REQ` (type Clarification).
3. Do not copy backend docs into this repo; link by relative path so there is one source of truth.
4. The sibling repositories (`/mnd-admin-webapp`, `/mnd-store-api`, `/mnd-iam-api`) are never edited from here.

### Source of truth for API contracts
- A route, field, code or behavior is available only if accepted backend docs or implemented backend tasks/source describe it. Request files are proposals, not contracts, including ours.
- Do not implement a screen against a requested API as if it existed. Until the backend accepts and documents it, build behind a mock or adapter clearly marked provisional, and note the dependency in the task ledger.
- The backend records the outcome of a request (adopted, deferred, not adopted) in an ADR and moves the file to `processed/`. If a request file disappeared, look in `processed/` and the backend `adr/INDEX.md` before writing a new one.

### Writing a request file
One file per request, English, self-explanatory to a backend reader who has not seen this repo.
- **Where:** `/contracts/backend-requests/` for mnd-store-api; `/contracts/iam-requests/` for mnd-iam-api. Which backend owns a route: `/system/iam/**`, `/auth/**` and step-up are IAM (via the gateway after the cutover, decision 25); everything else under `/system/**` is store-api. When unsure, address the store and name IAM as a co-owner.
- **Filename:** `SYSTEM-REQ-<YYYY-MM-DD>-<kebab-case-summary>.md` (the `SYSTEM-REQ-` prefix marks this app; the admin app uses `ADMIN-REQ-`).
- **Template:**

```markdown
# SYSTEM-REQ: <short title>

- **Type:** New endpoint | Change request | Clarification
- **Requested by:** mnd-system-webapp
- **Target:** mnd-store-api | mnd-iam-api
- **Date:** <YYYY-MM-DD>
- **Priority:** Blocking | High | Normal
- **Related system task:** <e.g. SYS-021, or "none">
- **Related backend docs:** <relative paths to the ADRs/SADs this touches>
- **Related decisions:** <user decision date (id), or "none">

## Problem
What the operator needs to do and why current APIs do not support it.

## Current behavior
The existing route/contract (with doc references or source paths), or "none".

## Requested change
Method + path, parameters/body, response shape (envelope), status and stable
`errors[].code`/`reason` values, pagination/sorting/filtering, the `platform.*`
permission required and whether step-up applies.

## Example
A sample request and response.

## Constraints and open questions
Compatibility, security (MFA, audit, personal data masking), performance,
data ownership, and anything the backend needs to decide.
```
- After writing the file, record its filename in the related task ledger and in the SAD row it unblocks. Requests that overlap an existing `ADMIN-REQ` should cite it instead of duplicating it.
- A request file lives outside this repository; the task ledger carries the filename and a one-paragraph summary so the repo history stays self-explanatory.

## 8. Architecture Boundaries (Mandatory)
Source code is split into layers. `npm run lint` enforces the boundaries; a lint error is a failed check. (Adopted from the admin app; ADR-001.)

### Layout
```text
src/
  main.jsx            Vite entry: mounts <App/> and imports styles/style.scss (nothing else)
  app/                Bootstrap, providers, router, route table, app-wide composition
  common/             Domain-neutral code: HTTP client, query client, shared components, hooks, utils
  features/<domain>/  One folder per platform domain. index.js is its public API
  styles/             Global SCSS foundation (§6)
```
Built feature folders: `iam`, `system` (UI defaults, event outbox: `EventsPage`, SYS-018), `security` (SYS-019: publishable keys; SYS-022: client provisioning `ClientsPage`, `/security/clients`, behind `VITE_IAM_ROUTES_LIVE`, one proof per call for target `client:<id>`; SYS-021: MFA reset `MfaResetPage`, `/security/mfa-reset`, proof target `mfa-reset:<id>`). Screen tests for IAM-only routes use `renderApp({ iamLive: true, me })`: the identity is still read from `/iam/me` there (`createAppServices` gets no IAM flag), so stub the grants with `me`, not a `/system/iam/me` handler (lesson, run 15). Convention from SYS-019: a one-time secret returned by a guarded write is passed to component state inside the mutation function and removed from the mutation result, so no TanStack cache holds it; a mutation triggered by a click also needs a ref guard against a double click (`isPending` is one tick late). Planned feature folders (created only by the task that fills them): `iam` (session, access model, sign-in, step-up), `system` (workflows, notifications, search, dashboard, ui defaults, outbox), `security` (platform roles, MFA reset, clients, audit; final name chosen by SYS-021), (chat moderation, local market and feedback screens stay in the admin app, ADR-002 = B). Inside a feature use `api/`, `components/`, `hooks/`, `pages/`, `utils/`; create a subfolder only when it has a file.

### Routes
- `src/app/routes/route-table.js` is the only list of routes. Each entry declares layout, access rule, availability and navigation section. Never hard-code navigation elsewhere.
- A feature delivers a page by exporting it from its `index.js` and registering it lazily in the router.
- Use backend permission codes, never role names (the draft's `SUPER_ADMIN`/`SYSTEM_OPERATOR` are rejected). Access rules are `Access.platform('platform.x.read', …)` (any of the codes), `Access.SESSION`, composed with `Access.any`/`Access.all`. This app has no store rules.
- A route whose backend endpoint is missing is marked `unavailable` with its tracking `SYSTEM-REQ`, not hidden silently and not wired to a guess.
- Guards only control rendering. Every page handles 403 (`ErrorState`/`AccessDeniedPage`). Platform codes are empty without MFA: a person without MFA sees an explanation (enroll MFA), not a bare denial.
- The shell renders each page's `h1`, breadcrumbs and `document.title` from the route table; pages do not render their own `h1` (`usePageTitle()`, `<PageActions>`).

### Import aliases
| Alias | Path |
| --- | --- |
| `@app/*` | `src/app/*` |
| `@common/*` | `src/common/*` |
| `@features/*` | `src/features/*` |

`jsconfig.json` `paths` is the single source of truth (Vite, ESLint resolver and editor read it). Keep it plain JSON. Use aliases across layers/features, relative imports within one.

### Import rules
| From → To | `app` | `common` | another feature | same feature/layer |
| --- | --- | --- | --- | --- |
| `main.jsx` | ✅ | ❌ | ❌ | — |
| `app` | ✅ | ✅ | ✅ `index.js` only | ✅ |
| `features/<x>` | ❌ | ✅ | ✅ `index.js` only | ✅ |
| `common` | ❌ | ✅ | ❌ | ✅ |

1. **Public API only.** Deep imports into another feature are lint errors.
2. **One-way dependencies:** `app` → `features` → `common`.
3. **Every file belongs to a layer** (`boundaries/no-unknown-files`).
4. **No cross-feature state mutation;** use the other feature's public API or exported query keys.
5. **Export deliberately.**
6. Do not disable boundary rules inline; change a boundary only through an ADR.

### Tooling
- UI widgets are our own, in `src/common/components/ui/`. Never add a UI component library. Every interactive widget test includes `axeViolations()`. Overlays use `Dialog`/`Drawer`/`ConfirmDialog`. Forms that can lose edits use `useUnsavedChanges`. Lists use `DataTable` + `Pagination` + `FilterBar` with filters in the URL (`useUrlFilters`).
- Language: JavaScript/JSX, automatic JSX runtime. React 19 + Vite (the draft's React 18 is superseded, ADR-001).
- Router: `react-router` 7 (as in the admin app; the draft's "React Router v6" is superseded, ADR-001).
- `eslint.config.js`: `@eslint/js` recommended, `eslint-plugin-react-hooks`, `eslint-plugin-boundaries`, the UI-framework import ban.
- Dependencies are pinned exactly (as in the admin `package.json`). Adding a dependency needs a reason in the task ledger; installing is allowed only inside an activated task.

### Done checklist for code changes
- `npm run lint` passes.
- `npm test` passes (includes `tests/architecture/` and `tests/styles/`).
- `npm run build` passes (no Sass deprecation warnings).
- UI change: stubbed Playwright for the touched screens passes, with `noSidewaysScroll`, a screenshot to `testInfo.outputPath()` and `axeViolations(page)` → `[]` at desktop and phone width.
- The task ledger, `tasks/README.md` and this file are updated; the commit follows §10.

## 9. API, Data and Error Conventions (Mandatory)
The shared layer lives in `src/common/` (SYS-004). Features build on it and must not re-implement it. These conventions are copied from the admin app, which has proven them; the admin file has the reasoning and the code references.

### Calling the backend
- **Only through the shared client** (`useApiClient()` → `api.get/post/put/patch/delete`). No `fetch`, axios or other HTTP client in features. Endpoint functions live in `features/<domain>/api/`; `common/` is endpoint-free.
- **Use only verified contracts** (§7). Unverified → `SYSTEM-REQ` + marked provisional adapter.
- **What a call returns:** the client unwraps the envelope to `{ data, meta }`; every failure rejects with `ApiRequestError`.
- **Never send secrets from the browser:** the client refuses `sk_…` bearer tokens and secret-key headers (the draft's `X-System-Api-Key` header is rejected).
- **Authentication:** OIDC authorization code + PKCE against mnd-iam-api (`oidc-client-ts`), then the session established as in admin TASK-004/TASK-020. The session store holds the bearer token **in memory**; an explicit `Authorization` header wins only for MFA/device challenge steps owned by `iam`.
- **A 401 that is the answer, not a dead session:** pass `{ localUnauthorized: true }` to a call whose 401 means a wrong one-time code (the MFA setup routes, `features/iam/api/mfa-api.js`): the client then neither renews the session nor retries (a retry would spend another attempt).
- **One-time secrets:** show them with `OneTimeSecretDialog` (held in component state, cleared in `onConfirm`, never in a query cache or storage).
- **Step-up (ADR-029):** guarded mutation → `useStepUp().withStepUp((headers) => api.put(path, body, { headers }), { action, targetRef })`; retries once with `X-Step-Up-Token` only after `403 STEP_UP_REQUIRED`; rejects with `StepUpCancelledError` on cancel. Never spend a proof on a no-op.
- **Base URL:** `VITE_API_BASE_URL` (default `/api`). Dev: Vite proxies `/api/*` to `API_PROXY_TARGET` (default `http://localhost:8081`), stripping `/api`. No other base URL (§1).
- **Gateway switch:** until the gateway routes `/api/system/iam/**`, IAM-only routes answer 404 from store-api. They sit behind one switch (`iamRoutesLive()` in `src/common/config/env.js`, `VITE_IAM_ROUTES_LIVE`, default off), as in admin.

### Server state (TanStack Query)
- Server data goes through TanStack Query, not `useEffect` + `useState`; pass the query `signal`. No Zustand for server data (the draft's session store with `persist` is rejected; ADR-001).
- Keys come from `createQueryKeys('<domain>')`; export them from the feature `index.js`. Invalidate: create/delete → lists; update → detail + lists; feature-wide → `all`; another feature → its exported keys.
- Retries: queries retry only on network/5xx (max 2); mutations never retry.
- **Refresh policy for operational lists:** refetch on window focus, no interval polling (user decision 2026-12-04 (follow-up 6)). A "Refresh" button is always offered. Any exception (live trace polling) needs an ADR.
- **Sensitive reads** (audited personal data, one-time tokens) use `gcTime: 0` mutations behind an explicit click and are never cached or logged.

### Writes
- Every operator write is confirmed (what, which record, consequence), awaits the server answer, and replaces/invalidates the cached record; the UI never shows a success the server has not confirmed.
- Retry safety: a write that carries an `Idempotency-Key` gets one key per user intent; a write that is not replay-safe locks the form after an unknown outcome and says to check the record first. A state-machine action (resume, cancel) offers only what the current status allows; `404`/`409` close the dialog, explain, and reload.
- Branch on stable `errors[].code`/`reason`, never on message text. Branch on HTTP status first: `UNAUTHORIZED`/`FORBIDDEN` codes arrive at the IAM cutover and today's `VALIDATION_ERROR` for 401/403 must keep working.

### Errors
`ApiRequestError.kind` comes from the HTTP status.

| Status | `kind` | Handling |
| --- | --- | --- |
| 400 | `validation` | `fieldErrors[path]` next to inputs, `formErrors` above the form |
| 401 | `unauthorized` | The session expires itself; features do nothing extra |
| 403 | `forbidden` | Access-denied state; check `isStepUpRequired` and run the verification flow |
| 404 / 409 / 429 | `not-found` / `conflict` / `rate-limited` | Explain what happened and offer the safe next step |
| 422 | `unprocessable` | Domain rule; show the backend message |
| 5xx, unreadable | `server` | `ErrorState` with retry |
| no response | `network` | `ErrorState` with retry |

`ErrorState` shows the request reference (`X-Request-Id`). `ErrorBoundary` wraps the app. Transport and query modules are plain JS with no React imports.

### Tests
- `npm test` runs Vitest (jsdom, Testing Library); tests are co-located `*.test.js(x)`; architecture tests in `tests/architecture/`, style tests in `tests/styles/`.
- **Strict stubbed backends.** Vitest: `createStubBackend({ 'GET /path': ok(...) })` in `src/common/testing/stub-backend.js` (helpers `ok`, `fail`, `paged`, `meResponse`; an unanswered call is recorded in `stub.unexpected` and the client reports a network error); `axeViolations(container)` in `src/common/testing/a11y.js`; `PLATFORM_PERMISSIONS` (the 23 IAM codes, compared with the IAM source) in `src/common/testing/platform-permissions.js`. `renderApp` arrives with the shell (SYS-009). Playwright (`e2e/*.spec.js`, Chromium, desktop and phone width): `test` from `e2e/support/backend.js` gives `backend.on('METHOD /path', ok(...))` (an unstubbed `/api` call answers 404 and fails the test with its method and path) and a `foreignRequests` fixture (any request leaving the origin fails the test); helpers `ok`, `fail`, `paged`, `meResponse`, `noSidewaysScroll`, `axeViolations(page)`, `openNav` (placeholder). Smoke spec: `e2e/smoke.spec.js`.
- `npm run check` = lint, then `npm test`, then `npm run build` (stops at the first failure). `npm run report:bundle` prints the gzip size against the SAD §17 budget (report only). Browsers: `npx playwright install chromium` is a user/host step.
- Live-stack specs (`e2e/live/`, `playwright.live.config.js`) run against the backend dev stack (store ADR-055), never in `npm test`; phone codes are scarce (ADR-029); traces stay off. Follow the admin conventions when SYS-005/SYS-032 create them.
- **Specs wait for side effects (lesson, run 8):** when the UI updates before an asynchronous side effect (redirect, request), wait for the effect (`expect.poll`, `page.waitForRequest`) before asserting it; never assert a request log right after a visible state change. A feature test cannot import `src/app/testing/render-app.jsx` (boundaries): screen tests that need `renderApp` live in `src/app/pages/`.
- **Axe waits for CSS transitions (lesson, runs 12+13):** a just-enabled control is measured mid colour fade and fails colour-contrast. `axeViolations` (Playwright) waits for finite CSS transitions to settle before running axe; do not work around it with fixed sleeps.
- **A persistent toast can cover a row action (lesson, runs 12+13):** the toast region is outside any modal, so a toast raised inside a dialog (e.g. Copy) stays and can cover controls behind it, and it cannot be closed while the dialog is open. Specs dismiss the toast after the dialog closes, before clicking the action under it.
- Every route-table entry has a test that a person without the code is denied and sees no request for it.

## 10. Git and Commit Format
- Work only on the current branch of this worktree (`sandbox/main`). **Never push.**
- Setup/governance commits: `docs(rules): <summary>`.
- Task commits: `type(scope): summary (SYS-NNN)` with types `feat`, `fix`, `test`, `docs`, `refactor`, `chore`; scope = feature or layer; body lists what changed and any `SYSTEM-REQ` filed. One commit per task, including its task file, plan/spec updates and this file.
- Commit messages end with the attribution line given by the harness for the session.
- Never commit `.rules/local.env`, secrets or build output.
