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

## Run 11 extension: list the existing defaults (SR-07)
- Brief (approved under autopilot): list the zones/entities that have a system default so the operator picks one instead of typing; show `updatedAt`; refuse `defaults` as a zone/entity name client-side with a clear message. Out: showing a configuration body in the list, an author column (the store has none), editing a person's own configuration.
- Built: `listSystemDefaults` in `src/features/system/api/ui-defaults-api.js` (`GET /system/ui/layouts/defaults` -> `{zone, updatedAt}`, `GET /system/ui/views/defaults` -> `{entity, name, updatedAt}`, normalised to `{key, name, updatedAt}`); `useSystemDefaultsList(kind)` (list of the chosen kind only; reloaded after a save or removal); a "with a system default" table in `UiDefaultsPage.jsx` whose "Open <key> [<name>]" button fills the form and loads the configuration (a view opens with `?name=`); `validateKey(..., { reserved: true })` refuses exactly `defaults` for a zone or entity (not for a view name, which the store still allows). Typing a name that has no default yet still works (that is how one is created).
- Unique names: the table captions are "System defaults by zone" / "System defaults by entity and view name" so they do not collide with the `Zone`/`Entity` field labels (lesson from run 5).
- ASSUMPTION (needs user confirmation): the reserved word `defaults` and its exact, case-sensitive match are the store's ASSUMPTION (ADR-092 D1); client check in `src/features/system/utils/ui-defaults.js` (`RESERVED_KEY`). The list shows a failed/empty state but no paging (the store answers at most 500 plain items).
- Spec: `e2e/ui-defaults.spec.js` stubs both list routes (strict), opens the listed zone by the exact button name and checks it is inside the viewport; the list reload after each write is excluded from the call-order check. `--list` shows 2 tests; not run (host).
- Gates: `npm run lint` clean; vitest `src/app src/features tests/architecture` pass (new: 5 page cases, api list, reserved-name rule); `npm run build` OK. No `src/styles/` change, no admin copy. Full suite: not run (scoped per testing plan).

- Host evidence (run 11, orchestrator): scoped gate at `141b1dd` (log `logs/host-gate-system-scoped-141b1dd.log`): lint clean, vitest 54 files 406 passed / 1 skipped, build OK, Playwright `publishable-keys.spec.js` + `ui-defaults.spec.js` 4/4 (desktop + mobile), repeated 3x: 12/12. Run 11 merged: `main` = `sandbox/main` = `141b1dd`. The updated `ui-defaults.spec.js` has now run on the host. Full suite: not run (scoped per testing plan).
