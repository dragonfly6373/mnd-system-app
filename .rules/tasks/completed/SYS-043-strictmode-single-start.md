# SYS-043: Start the session once under React StrictMode

- **Status:** approved (autopilot); Completed 2026-12-04 (run 8)
- **Priority:** P1 (review finding)
- **Plan:** [Identity and application shell](../../plans/02-identity-and-application-shell.md)
- **Specification:** run-8 review finding; SYS-007 callback handling
- **Depends on:** SYS-007
- **Gates:** none
- **Copies from the admin app:** none

## Objective
`App.jsx` created the services and called `sessionStore.start()` inside a `useState` initialiser. StrictMode runs initialisers twice in development, so two session stores started and the single-use `/auth/callback` code could be exchanged twice (one exchange fails; the kept store may be the failed one). Process the callback exactly once per page load, StrictMode stays on.

## Scope / Non-scope
- In: `src/app/runtime.js` (module-level, cached `getAppRuntime()`; `startSession()`; test reset), `App.jsx` using it, a StrictMode unit test.
- Out: disabling StrictMode; changing the session store.

## Acceptance criteria
- Rendering `<StrictMode><App/></StrictMode>` creates the services once and calls the token source's `completeSignIn` once; with injected services the session also starts once.
- The test fails against the old behaviour (checked by disabling the cache: `created` was 2).

## Ledger
- 2026-12-04 (run 8): built. Services and router are created outside React in `runtime.js` (cached for the page load); injected services (tests) rely on the store's own idempotent `start`. HMR of `runtime.js` itself resets the cache (development only, harmless). Test: `src/app/App.strict-mode.test.jsx` (mocks `createAppServices` to count creations, uses the fake issuer).
- Gates: `npm run lint` pass; `npx vitest run src/app --maxWorkers=2` 9 files / 81 tests pass; `npm run build` pass. Full suite: not run (scoped per testing plan). No Playwright spec changed.
- 2026-12-04 (run 8 host gate, orchestrator): VERIFIED at `bcd43c6` (log `logs/host-gate-system-full-bcd43c6.log`): lint clean, vitest 48 files 356 passed / 1 skipped, build OK, Playwright 30/30 (incl. `oidc-desktop` + `oidc-mobile`). Merged: `main` = `sandbox/main` = `bcd43c6`.
