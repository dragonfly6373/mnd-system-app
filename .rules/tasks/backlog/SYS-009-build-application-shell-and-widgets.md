# SYS-009: Build the application shell and widget baseline

- **Status:** Proposed (not started)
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
