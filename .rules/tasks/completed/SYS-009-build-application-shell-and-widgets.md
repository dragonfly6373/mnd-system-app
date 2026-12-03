# SYS-009: Build the application shell and widget baseline

- **Status:** Completed (2026-12-03)
- **Priority:** P0
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** `RULES.md` §6, §8 "Pages in the shell"/"Tooling"; SAD §2, §17; design plans 02–03
- **Depends on:** SYS-003, SYS-008
- **Gates:** none
- **Copies from the admin app:** `src/app/layouts/OperationalLayout.jsx`, `src/common/components/layout/` (`PageChrome.jsx`, shell parts), `src/common/components/feedback/` (`LoadingState`, `EmptyState`, `ErrorState`, `ErrorBoundary`), `src/common/components/notifications/` (toasts, `useNotify`), `src/common/components/ui/` (the widgets the first screens need: `Button`, `Field`/inputs, `Alert`, `Card`, `Badge`, `DataTable`, `Pagination`, `FilterBar`, `Dialog`, `ConfirmDialog`, `Drawer` if present, `Tabs`, `KeyValueList`, `MetricCard`, `Icon`), `src/common/hooks/` (`useUrlFilters`, `useUnsavedChanges`), their tests

## Objective
A usable shell and the baseline widgets for the first domain screens, built on the SCSS foundation, accessible and responsive.

## Scope / Non-scope
- In: authenticated shell (top bar with environment label, account menu, sign-out; side navigation from the route table, collapsing to a phone "Menu" toggle; page chrome with `h1`, breadcrumbs, `document.title`; skip link; footer status chip slot), auth layout, shared states, toasts, widget baseline with tests (`axeViolations()` in every interactive widget test), a `/__ui` dev-only widget gallery, the platform home placeholder page (cards arrive in SYS-011), `/access-denied` and `/enroll-mfa` pages.
- Out: domain widgets that no planned screen needs (`TreeView`, `FileDrop`, `Popover`, etc. are copied only when a screen requires them).

## Acceptance criteria
- Playwright (desktop and phone): shell renders for a stubbed session; navigation lists only routes the grants allow; `noSidewaysScroll`, screenshot evidence and `axeViolations` clean on home, access-denied, enroll-mfa and the sign-in pages.
- Pages never render their own `h1`; a test enforces it for registered pages.
- Keyboard: skip link, menu toggle, dialog focus trap and return focus verified by Vitest/Playwright.
- No inline visual styles; no new stylesheet files; the design-sync test still passes.
- Reduced-motion and focus-ring checks from SYS-003 still pass.

## Implementation steps
1. Copy shell and the widget baseline; delete store-only chrome (store switcher, store-kind badge).
2. Compose the layout from the route table; add the footer status slot (used by SYS-017).
3. Add e2e specs with evidence; run the done checklist; update RULES §8 and the widget list.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. UI text language: English (RULES §6).
- 2026-12-03 (build run 3, autopilot: activated and completed): built the shell (`src/app/layouts/OperationalLayout.jsx`: skip link, brand, phone "Menu" toggle, navigation from the route table, environment badge, account menu, page header with breadcrumbs / `document.title` / focus move, footer `StatusSlot`), error boundaries (`AppProviders`, `RouteErrorPage`), toasts, and the widget baseline with their tests (ledger rows). `/access-denied` and `/enroll-mfa` pages came with SYS-008. The Home page is a placeholder until SYS-011.
- Scope cuts, recorded: the `/__ui` dev gallery was NOT copied (it needs widgets no planned screen uses: Combobox, FileDrop, TreeView, Drawer, Switch, MediaGrid, etc.); each copied widget keeps its own `axeViolations()` test. Backlog candidate: a small gallery over the copied widgets. `Drawer` does not exist in the admin app. `useSavedView` / `useSavedFilterKeys` not copied (no saved views here).
- Footer status chip: only the slot exists (`src/app/layouts/StatusSlot.jsx`); `/health` is plain text, so SYS-017 needs a raw text read in the client or a dedicated reader (SYS-006).
- ASSUMPTION (needs user confirmation): new optional env `VITE_ENVIRONMENT_LABEL` (public, default empty) for the header badge (brief: "top bar with environment label"). `src/common/config/env.js`, `.env.example`.
- Gates: `npm run lint` pass; vitest `src tests` (34 files, 255 tests, the whole vitest suite in practice because the run touched shared `common/` widgets; recorded as such) pass; `npm run build` pass (postbuild check pass); `npm run report:bundle`: initial JS 138.8 kB gzip (budget 200); Playwright `--list`: 18 tests in 3 files (smoke, sign-in, shell x6 routes, desktop and mobile); not run (host gate). The shell spec checks h1 per route, nav links, `noSidewaysScroll`, screenshot, axe and that only `GET /iam/me` is called; it never reloads or navigates after sign-in.
- Keyboard evidence: Vitest covers the skip link target, the menu toggle (aria-expanded, Escape returns focus to the toggle) and the dialog focus trap in `overlays.test.jsx` (copied); the Playwright check of the same is left to the host run.
- Host evidence (run 3, scoped gate at `40238a8`, log `logs/host-gate-system-scoped-40238a8.log`): npm ci OK, lint clean, vitest 254 passed / 1 skipped, build OK (dev-adapter check clean), Playwright 17/18. The one failure was `[mobile] e2e/sign-in.spec.js:6` (account popover off-screen at phone width, SYS-009 shell); fixed in `414b6ac` with a viewport guard in `signOut()`; host e2e re-run pending. Full suite: not run (scoped per testing plan).
- 2026-12-04 (run 5, host evidence): orchestrator verified and merged run 4. `main` was rewritten outside the sandbox (same trees, new ids); this task now sits in `ef3d8c1` (popover fix) and `a84d419`. Host FULL gate at `a84d419` (log `logs/host-gate-system-full-a84d419.log`): npm ci OK, lint clean, vitest 36 files 262 passed / 1 skipped, build OK (dev-adapter check clean), Playwright 18/18 including `[mobile] sign-in.spec.js:6` (popover fix confirmed on host). Old ids in earlier ledger lines no longer exist; use `git log`.
