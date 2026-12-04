# SYS-018: Event outbox operations

- **Status:** Completed (2026-12-04, run 9; approved (autopilot); stubbed, live checks [HOST])
- **Priority:** P2
- **Plan:** [03 Platform operations](../../plans/03-platform-operations.md)
- **Specification:** SAD §8 (`specs/02-1_SAD_System_Webapp.md`), `input/STORE-ANSWER-2026-12-04-event-outbox-operator-routes.md`, store ADR-090 and SAD §13.3
- **Depends on:** SYS-009, SYS-010
- **Gates:** SR-03 (ANSWERED 2026-12-04), HOST for the live check
- **Copies from the admin app:** none (the list patterns are this app's own `DataTable`, `Pagination`, `FilterBar`, `useUrlFilters`)

## Objective
An operator with `platform.workflows.read` (or `operate`) sees the platform's outbox events, filters them by state and type, and, with `platform.workflows.operate`, requeues a dead event after a confirmation.

## Scope / Non-scope
In: the `/events` screen (navigation entry, filters, offset paging, loading/empty/error states, confirm, toasts), API module, TanStack hooks. Out: an event detail route and payloads (the backend has none), dashboard counts (candidates for a later store request), a step-up on requeue (store ASSUMPTION ADR-090 D5: none; no action is invented), any MFA enrollment screen (SR-02 is open).

## Acceptance criteria
1. `GET /system/events` with `state`, `type`, `page`, `limit`; only set filters are sent; the URL holds the filters; hand-edited bad values fall back to defaults (never a 400 from the client).
2. Items show type, state (text badge), record, attempts, last error (plain text, never HTML), next attempt, created. Requeue only on dead rows and only when the grants do not deny `platform.workflows.operate`.
3. Requeue: confirm first; 204 -> toast and reload; 409 -> "Already handled" toast, dialog closes, reload; 404 -> "Event not found" toast, reload; 403 -> stays in the dialog with an explanation; other failures -> `ErrorState` in the dialog.
4. Route `/events` is gated on `platform.workflows.read` or `operate`; the navigation entry follows; a person without either sees the access-denied page and no `/system/events` request.
5. Unit tests and a Playwright spec with strict stubs at desktop and phone width.

## Implementation steps
`src/features/system/api/events-api.js`, `hooks/useEvents.js`, `utils/events.js` (+ `events-copy.js`), `pages/EventsPage.jsx`, exports in `index.js`; route table and router entries; tests below.

## Ledger
- 2026-12-04 (run 9): brief approved under autopilot; built as above.
- Decisions: 409 and 404 are branched on the HTTP status (RULES §9), not on the `eventNotDead:` message prefix (the status is enough: the only 409 this route sends is "not dead"). The requeue button is hidden only when the grants DENY `operate`; with unknown grants (identity failed to load) it is shown and the backend's 403 decides (as everywhere in the app). The list keeps the previous page visible while the next loads (`keepPreviousData`). The type filter is applied with an "Apply" button (no debounce) so a request is not sent per keystroke; its length is validated (80, the backend limit). `useRequeueEvent` invalidates the lists on every outcome, so the list always shows the server state.
- CONFIRMED by user decision 2026-12-04 (S9) (store ADR-090 D1/D4/D5): the permission split (screen on `platform.workflows.read`/`operate`, requeue on `operate`) and "no step-up on requeue" are used as the store built them. Our own status-based 409/404 branching in the screen stays an ASSUMPTION (needs user confirmation). Applied in `src/app/routes/route-table.js` (the `/events` entry) and `src/features/system/pages/EventsPage.jsx` (`OPERATE`). If the user wants a step-up, the store adds `EVENT_REQUEUE` and the page wraps the call with `withStepUp`.
- Tests: `src/features/system/utils/events.test.js`, `api/events-api.test.js` (query building, encoded id, 204, 409), `src/app/pages/EventsPage.test.jsx` (feature tests cannot import `app`; 11 cases through `renderApp`: plain-text last error with an injected `<img>`, filters in the URL, paging, empty, requeue success / 409 / 404 / 403, read-only, 403 list, no permission, navigation), `route-table.test.js`, `OperationalLayout.test.jsx` (nav now lists the entry), `e2e/events.spec.js` (4 specs x 2 projects: list/filter/requeue, 409, read-only, no permission; every clicked control checked inside the viewport; `expect.poll` for the filtered request and the requeue call; `e2e/shell.spec.js` nav expectations updated).
- Gates: `npm run lint` pass; `npx vitest run src/features/system src/app tests --maxWorkers=2` 21 files / 147 tests pass; `npm run build` pass; `npx playwright test e2e --list` 38 tests in 9 files (new: `events.spec.js` x 8). No `src/styles/` change, so no design-sync. Playwright run: HOST. Full suite: not run (scoped per testing plan).
- Host-only: the new Playwright spec; the live routes against the store stack (`EventOperationsController` is merged at store `8c3d2480`).
- Follow-ups (candidates): dashboard counts `events.dead` / `events.pendingOlderThan1h` on the home page (needs a store request); a masked detail route (store has none).
- 2026-12-04 (run 10): host gate evidence (orchestrator). FULL gate at `64476ea` (log `logs/host-gate-system-full-64476ea.log`): lint clean, vitest 51 files, 378 passed / 1 skipped, build OK, Playwright 38/38 (all specs incl. `events.spec.js` and `shell.spec.js`, desktop + mobile). `events.spec.js` repeated 3x: 24/24 (stable). Still host-only: the live `/api/system/events` check against the store stack.
