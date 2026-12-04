# SYS-016: Build the UI defaults screen (system default layouts and views)

- **Status:** Completed (2026-12-04, autopilot run 5) for the stubbed scope; the zone list stays typed until SR-07; live use is host-only
- **Priority:** P2
- **Plan:** [Platform operations](../../plans/03-platform-operations.md)
- **Specification:** SAD §10 (UI defaults row); store `UiConfigurationController` and `UiConfigurationService` (read-only source)
- **Depends on:** SYS-009, SYS-010
- **Gates:** [SR-07] only for listing zones and entities that have a default (not filed here: no route list is built); typed names work without it
- **Copies from the admin app:** none (admin's `ui-preferences-api.js` covers the caller's own preferences, not defaults, and was not copied)

## Objective
A platform operator with `platform.ui.defaults.manage` reads, writes and removes the system default layout of a zone and the system default view of an entity.

## Scope / Non-scope
- In: route `/ui-defaults` (guard `platform.ui.defaults.manage`), kind choice (layout zone or view entity plus optional view name), typed name checked against the backend pattern, read of the caller's effective configuration with its `source`, JSON editor (one object, at most 64 KB, checked before sending), confirmed save (`PUT …/default`) and confirmed removal (`DELETE …/default`), server-confirmed outcome only, backend errors (`403`, `400`, `413`) shown without a false success.
- Out: listing which zones and entities have a default (SR-07); editing a person's own configuration; a visual layout designer; step-up (the backend does not ask for it on these routes).

## Acceptance criteria
- Nothing is sent before the confirmation; invalid names and invalid JSON make no request.
- The page says when the server returned the operator's own configuration instead of the default (the read cannot show the system default then).
- A `403` or `413` closes the dialog, shows the message, and keeps the text editable; success is claimed only after the server answered.
- Vitest for the input rules, the API paths and the page; stubbed e2e at desktop and phone with axe, no sideways scroll and the confirm buttons inside the viewport.

## Implementation steps
1. API, validation helpers, hooks, `DefaultEditor`, `UiDefaultsPage`; register the route and drop its `unavailable` marker.
2. Tests; update the navigation expectations (the screen is listed for operators with the code).

## Ledger
- 2026-12-04 (run 5): brief written, activated and built (autopilot). Files: `src/features/system/{api/ui-defaults-api.js,hooks/useUiDefaults.js,utils/ui-defaults.js,components/DefaultEditor.jsx,pages/UiDefaultsPage.jsx}`; route table and router; tests `ui-defaults.test.js`, `ui-defaults-api.test.js`, `src/app/pages/UiDefaultsPage.test.jsx`; e2e `ui-defaults.spec.js` and navigation expectations in `shell.spec.js`, `route-table.test.js`, `OperationalLayout.test.jsx`, `router.test.jsx`. No `src/styles/` change (no design-sync run).
- Contract fact (from source, not yet in the inventory): `GET /system/ui/layouts/{zone}` returns the caller's own row first, else the system default, so a system default cannot be read directly when the operator has an own row. Mitigation: the `source` badge and a warning. A route that returns the system default only would be a SYSTEM-REQ to store-api: proposed in the backlog list, not filed.
- ASSUMPTION (needs user confirmation): no step-up for save and remove (the backend does not require it; audit events `ui.layout_default_saved|deleted`, `ui.view_default_saved|deleted` exist). `src/features/system/components/DefaultEditor.jsx`.
- ASSUMPTION (needs user confirmation): the JSON is edited as raw text (no schema; the backend stores any object up to 64 KB). `src/features/system/utils/ui-defaults.js`.
- Gates: `npm run lint` pass; vitest `src/app src/features/system tests/architecture tests/app.smoke.test.jsx src/common/testing` pass (the touched navigation tests included); `npm run build` pass (dev-adapter check clean); Playwright `--list` `ui-defaults.spec.js` and `shell.spec.js`: 14 tests in 2 files. Playwright run: host gate. Full suite: not run (scoped per testing plan).

- Host evidence (run 6, orchestrator): gate at `47f42fc`: lint clean, vitest 44 files 307 passed / 1 skipped, build OK, Playwright 24/26; the 2 failures were `ui-defaults.spec.js:16` (desktop+mobile), `getByLabel('Zone', { exact: true })` matched nothing because the accessible name is "Zone (required)". Fixed in `5995fd7` (`getByRole('textbox', { name: 'Zone (required)', exact: true })`); Playwright 26/26 at `5995fd7`, lint clean (logs `logs/host-gate-system-scoped-47f42fc.log`, `...-5995fd7.log`). Lesson: an exact accessible name includes the visible "(required)" suffix; check names against the rendered label.
  Result for this task: PASSED on host e2e after the spec fix.

- 2026-12-04 (run 10): SR-07 FILED: `/contracts/backend-requests/SYSTEM-REQ-2026-12-04-ui-default-configurations-list.md` (checked `UiConfigurationController`: no list route). The zone list stays typed until the store answers.

- 2026-12-04 (run 11): SR-07 ANSWERED by the store (run 41); intake: `.rules/input/STORE-ANSWER-2026-12-04-ui-default-configurations-list.md` (original moved to `/contracts/system-notes/processed/`). Extension built in this run (see below).
