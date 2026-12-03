# Shared code ledger (ADR-001 D6: copy with provenance)

Every file copied from `/mnd-admin-webapp` gets one row. Fixes found here are reported to the user for the admin app; this repo never edits the sibling. Revisit a shared package at the end of Plan 02 (user decision 2026-12-03 (shared code)).

| This repo path | Admin source path | Admin commit | Adapted (what and why) | Task |
| --- | --- | --- | --- | --- |
| `jsconfig.json` | `jsconfig.json` | `9aa06a1` (copied from the admin worktree; run 2 data confirmed by the orchestrator) | none (aliases `@app`, `@common`, `@features` kept) | SYS-001 |
| `vite.config.js` | `vite.config.js` | `9aa06a1` | removed the admin-only CORS request reference in a comment; vitest `include` also matches `tests/**/*.test.jsx` | SYS-001 |
| `eslint.config.js` | `eslint.config.js` | `9aa06a1` | base only: recommended, react-hooks, UI-framework import ban; boundaries plugin, resolver and transport-module rule left for SYS-002/SYS-004 | SYS-001 |
| `.gitignore` | `.gitignore` | `9aa06a1` | dropped the admin live-suite state entry | SYS-001 |
| `.env.example` | `.env.example` | `9aa06a1` | kept `VITE_API_BASE_URL` and `API_PROXY_TARGET`; dropped OIDC and IAM-switch entries (they arrive with SYS-007/SYS-008) | SYS-001 |
| `playwright.config.js` | `playwright.config.js` | `9aa06a1` | port 5299, traces off, no OIDC/IAM env, no live project | SYS-001 |
| `package.json` pins | `package.json` | `9aa06a1` | exact pins for the subset needed now; `react`/`react-dom` 19.3.1 and `vite` 6.4.5 are the admin's installed versions (its ranges are `^19.1.0`, `^6.3.5`) | SYS-001 |
| `package-lock.json` | `package-lock.json` | `9aa06a1` | seed only: `npm install` pruned it to this app's tree (a fresh resolve crashed npm 10.9.9 arborist with "edgesOut" on the peer set) | SYS-001 |
| `index.html` | `index.html` | `9aa06a1` | title `MND System` | SYS-001 |
| `eslint.config.js` (boundaries block) | `eslint.config.js` | `9aa06a1` | none beyond the SYS-001 base; message text trimmed (no plan link) | SYS-002 |
| `tests/architecture/boundaries.test.js`, `tests/architecture/fixture/**` | same paths | `9aa06a1` | fixture features renamed `catalog`→`iam`, `oms`→`system`; added a `tailwindcss` violation and a message assertion | SYS-002 |
| `src/styles/**` (`variable`, `layout`, `style`, `fonts`, `icons`, `fonts/`, `vendor/mdi-icons.scss`) | `src/styles/**` | `9aa06a1` | none: copied whole, token values and class names unchanged. No component styles were trimmed (all are generic widget styles that SYS-009 needs; a few comments mention a store switcher and product image placeholders, harmless). A distinct "System" accent was NOT introduced: it is a design choice, ASSUMPTION (needs user confirmation) that the admin theme is kept for now | SYS-003 |
| `.rules/design/output/scss/**` | `.rules/design/output/scss/**` | `9aa06a1` | `styles.scss` line 1 uses `@use "variables"` (the admin twin says `"variable"`, which does not resolve, so the admin's `design:build` fails; the sync test normalizes both). Reported for the admin app, not edited there | SYS-003 |
| `tests/styles/design-sync.test.js`, `tests/styles/reduced-motion.test.js` | same paths | `9aa06a1` | none (task reference comment kept) | SYS-003 |
| `package.json` scripts `design:build`, `design:watch`, `design:fonts`; `sass` 1.106.1 | `package.json` | `9aa06a1` | none | SYS-003 |
| `src/common/api/{http-client.js,api-error.js,ApiClientProvider.jsx,http-client.test.js}` | `src/common/api/` | `9aa06a1` | none (the comment citing an admin request file in `api-error.js` is historical); `ui-preferences-api.js` NOT copied (UI defaults are SYS-016) | SYS-004 |
| `src/common/query/{query-client,query-keys}.js`, `query-client.test.js`, `query-conventions.test.jsx` | `src/common/query/` | `9aa06a1` | none | SYS-004 |
| `src/common/config/env.js`, `env.test.js` | `src/common/config/` | `9aa06a1` | comments re-pointed (OIDC client is this app's own, ADR-001 D4 = X2; IAM switch serves SYS-021/022); test fixtures renamed from `mnd-admin` | SYS-004 |
| `src/common/utils/{form-errors,date-range,format}.js` + tests | `src/common/utils/` | `9aa06a1` | none; `money.js` and `save-file.js` NOT copied (no planned screen needs them yet) | SYS-004 |
| `package.json` dependency `@tanstack/react-query` 5.107.1 | `package.json` | `9aa06a1` | none | SYS-004 |
| `src/common/testing/a11y.js`, `a11y.test.js` | `src/common/testing/` | `9aa06a1` | comment re-pointed (no storefront theme doc); `axe-core` 4.14.0 added (admin pin) | SYS-005 |
| `e2e/support/backend.js` | `e2e/support/backend.js` | `9aa06a1` | strict fake backend kept; store data, store summaries, dev ID-token `signIn` and saved-view helper removed; `meResponse` has no stores and defaults to the 23 platform codes; matcher extracted to `e2e/support/stub-router.js` (unit-testable); added a foreign-origin request tracker | SYS-005 |
| `src/common/testing/stub-backend.js` (+ test) | `src/app/testing/render-app.jsx` (`json`, `ok`, `fail`, `paged`, `meResponse`) | `9aa06a1` | only the response helpers were taken; `renderApp` itself was NOT copied (no app, router or providers exist yet; SYS-008/SYS-009 add it); new strict `createStubBackend` | SYS-005 |
| `playwright.config.js` | `playwright.config.js` | `9aa06a1` | see SYS-001 row; no change in this task | SYS-005 |
| `src/common/components/ui/{Alert,Button,Icon,Field,VisuallyHidden}.jsx`, `Icon.test.jsx` | `src/common/components/ui/` | `9aa06a1` | none; the rest of the widget set comes with SYS-009 | SYS-007 |
| `src/features/iam/utils/return-path.js` | `src/features/iam/utils/return-path.js` | `9aa06a1` | `AUTH_PATHS` reduced to `/login`, `/auth/callback` (no invite or unauthorized pages) | SYS-007 |
| `src/features/iam/components/{AuthFailure,SessionProvider}.jsx`, `hooks/session-context.js` | `src/features/iam/` same paths | `9aa06a1` | none | SYS-007 |
| `src/features/iam/components/AuthPanel.jsx` | same path | `9aa06a1` | brand text `MND System` | SYS-007 |
| `src/features/iam/api/token-sources.js` (+ test) | `api/id-token-sources.js` | `9aa06a1` | rewritten, not copied: the source returns the issuer's **access token** (no ID-token exchange at store-api `/auth/login`); `UserManager` setup kept (in-memory user store, sessionStorage only for the PKCE round trip, no renew) | SYS-007 |
| `src/features/iam/utils/session-store.js` (+ test) | `utils/session-store.js` | `9aa06a1` | rewritten, same pattern (external store, in-memory token, expiry timer, `handleUnauthorized` compares the current token); removed MFA/device/invite states, device tokens and `phoneVerificationRequired` | SYS-007 |
| `src/features/iam/api/{current-identity-api,identity-keys}.js` (+ test) | `api/` same names | `9aa06a1` | no store grants (`toGrants` returns platform codes only) | SYS-007 |
| `src/features/iam/hooks/useCurrentIdentity.js` | `hooks/useAccess.js` (`useCurrentIdentity`) | `9aa06a1` | extracted; `useAccess`/`evaluateAccess` arrive with SYS-008 | SYS-007 |
| `src/features/iam/pages/SignInPage.jsx`, `utils/auth-errors.js` | `pages/SignInPage.jsx`, `utils/auth-errors.js` | `9aa06a1` | no router `useLocation`, no invite text; dev form pastes an **access token** and is reached only through `import.meta.env.DEV` (`DevTokenForm.jsx`); copy moved to `utils/sign-in-copy.js`; auth-errors trimmed to the steps this flow has | SYS-007 |
| `package.json` dependencies `oidc-client-ts` 3.5.0, `react-router` 7.18.5 | `package.json` | `9aa06a1` | exact admin pins; router is used from SYS-008 (`Button`'s `LinkButton` already imports it) | SYS-007 |
| `src/features/iam/utils/access.js` (+ test) | `utils/access.js` | `9aa06a1` | store rule kind and `UNKNOWN_GRANTS.stores` removed; `Access.all` added (RULES §8); `Access.platform` rejects codes without the `platform.` prefix; `pathForStatus` dropped (no MFA/device/invite steps); `IAM_PATHS` and `needsPlatformGrant` added | SYS-008 |
| `src/features/iam/hooks/useAccess.js` | `hooks/useAccess.js` | `9aa06a1` | `useCurrentIdentity` lives in its own file (SYS-007); `useAccess` also returns `me` | SYS-008 |
| `src/features/iam/components/RouteGuards.jsx` | same | `9aa06a1` | `AuthStepRoute` replaced by `SignInRoute`; callback guard reads the session's return path; `RequireAccess` sends an empty platform grant list to `/enroll-mfa` for rules that need a platform code | SYS-008 |
| `src/features/iam/pages/AccessDeniedPage.jsx` | same | `9aa06a1` | wording for platform permissions; no `/unauthorized` standalone route (`/access-denied` is an in-shell state) | SYS-008 |
| `src/app/routes/route-table.js` (+ test) | same | `9aa06a1` | rewritten for platform routes only: no store/settings layouts, planned routes declared `unavailable`, admin-hosted screens not declared (ADR-002 = B); typo guard against `PLATFORM_PERMISSIONS`; hard-coded link test | SYS-008 |
| `src/app/routes/router.jsx` | same | `9aa06a1` | no feature page map yet; `Suspense` and lazy registration pattern kept; no settings layout | SYS-008 |
| `src/app/routes/breadcrumbs.js` | same | `9aa06a1` | none | SYS-008 |
| `src/app/pages/UnavailablePage.jsx` | same | `9aa06a1` | none | SYS-008 |
| `src/common/components/feedback/{EmptyState,LoadingState}.jsx` | same | `9aa06a1` | none (the other feedback components come with SYS-009) | SYS-008 |
| `src/common/components/ui/{Badge,Card,ConfirmDialog,Dialog,FormActions,FormErrorSummary,KeyValueList,MenuButton,MetricCard,Tabs,Tooltip,DataTable,Pagination,FilterBar,SearchInput,UnsavedChangesPrompt,Progress,Popover,Timeline,DateRangeField}.jsx` and tests `{actions,display,filters,forms,menus,overlays,table,Tabs}.test.jsx` | same paths | `9aa06a1` | none. NOT copied (no planned screen): `Combobox`, `ChipList`, `FileDrop`, `TreeView`, `FormattedText`, `SavedViewControls`, `pickers.test.jsx`, `index.js` barrel, the `/__ui` gallery (it needs the uncopied widgets) | SYS-009 |
| `src/common/components/feedback/{ErrorBoundary,ErrorState}.jsx`, `feedback.test.jsx` | same | `9aa06a1` | none | SYS-009 |
| `src/common/components/notifications/NotificationProvider.jsx` (+ test) | same | `9aa06a1` | none | SYS-009 |
| `src/common/components/layout/PageChrome.jsx` | same | `9aa06a1` | none | SYS-009 |
| `src/common/hooks/{useUrlFilters,useUnsavedChanges}.js` | same | `9aa06a1` | none | SYS-009 |
| `src/app/layouts/OperationalLayout.jsx` | same | `9aa06a1` | store picker, store kind and the settings layout removed; brand `MND System`; environment badge (`VITE_ENVIRONMENT_LABEL`); footer with `StatusSlot` | SYS-009 |
| `src/app/pages/RouteErrorPage.jsx` | same | `9aa06a1` | `NotFoundPage` split into its own file with this app's wording | SYS-009 |
| `src/features/iam/components/AccountMenu.jsx` | same | `9aa06a1` | no phone-verification notice (token flow); shows the e-mail from `/iam/me` | SYS-009 |
| `src/app/AppProviders.jsx` | `src/app/providers/AppProviders.jsx` | `9aa06a1` | rewritten: `services` come from `createAppServices` (own file); no store provider, device tokens or step-up provider yet | SYS-009 |
| `src/styles/layout.scss` (`.app-header > .disclosure`) and `.rules/design/output/scss/layout.scss` | same | `5675e29` | added `margin-inline-start: auto` so the account menu is always at the header's end edge (admin's header has the store picker at the start, so its account button is already at the end; this app has no picker and, without the environment badge, the button sat at the start and its end-anchored panel opened off-screen on a 360 px phone). Popover.jsx unchanged | SYS-009 fix `414b6ac` |
| `src/features/iam/components/{StepUpProvider,StepUpDialog,CodeField}.jsx`, `hooks/step-up-context.js` | same | `5675e29` | imports point to `api/step-up-api.js`; no change in logic | SYS-010 |
| `src/features/iam/api/step-up-api.js` | `src/features/iam/api/auth-api.js` (step-up functions only) | `5675e29` | login, MFA challenge, device verification and invite calls dropped (issuer pages here); `StepUpAction` gains `IDENTITY_LINK` | SYS-010 |
| `src/features/iam/utils/auth-errors.js` | same | `5675e29` | not a copy of the table: this app keeps its own file and adds a per-step, per-kind table for `step-up` only; the 429 text names the limits | SYS-010 |
| `src/common/components/ui/OneTimeSecretDialog.jsx` (+ test) | `features/feedback/components/ShareDialogs.jsx` `TokenDialog` (pattern only) | `5675e29` | new shared widget: confirmation checkbox, no dismissal without it | SYS-010 |

Admin commit mapping (run 5, 2026-12-04): the admin `main` was rewritten outside the sandbox. Admin `5675e29` is now `30c5d5d` (same tree); `9aa06a1` rows keep their original id as provenance only. New rows use `30c5d5d`.
| `src/common/api/http-client.js` (+ test) | `src/common/api/http-client.js` | `30c5d5d` (SYS-004 row above keeps `9aa06a1`) | ADDED, not in admin: option `text: true` on a request reads a plain-text body (no envelope) and sends no bearer token; used for the public `GET /health` (SYS-017). Admin has no such option; report to the user if admin needs it | SYS-017 |
