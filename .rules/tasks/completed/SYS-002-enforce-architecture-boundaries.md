# SYS-002: Enforce architecture boundaries

- **Status:** Completed (2026-12-03, build run 2; autopilot)
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** `RULES.md` §8 (layout, import rules, aliases)
- **Depends on:** SYS-001
- **Gates:** none
- **Copies from the admin app:** the boundaries block of `eslint.config.js`, `tests/architecture/boundaries.test.js` and its `fixture/` (deliberate violations)

## Objective
Make the layers `app → features → common` and the feature public API (`index.js`) enforceable by lint and by a permanent regression test, before any feature code exists.

## Scope / Non-scope
- In: the `src/app`, `src/common`, `src/features`, `src/styles` folders with only the files needed (a feature folder is created only when it has a file), `eslint-plugin-boundaries` configuration, the `boundaries/no-unknown-files` rule, restricted React/hook imports in plain transport/query modules (the folder rule exists even if the modules arrive in SYS-004), the architecture test and fixtures, the rule that bans UI/CSS framework imports.
- Out: feature code.

## Acceptance criteria
- Valid imports (app → feature `index.js`, feature → common, within a layer) lint clean; each prohibited import (app → deep feature file, feature → another feature's private file via alias and via relative path, common → feature, feature → app, common → app, unknown file location) fails lint, asserted by `tests/architecture/boundaries.test.js`.
- A temporary `import … from 'tailwindcss'` fails lint with the ADR-001 message.
- `RULES.md` §8 matches the implemented config (update if it differs).

## Implementation steps
1. Copy the admin config block and test; adapt layer names and remove store-only references.
2. Create fixtures for each violation under `tests/architecture/fixture/` (ignored by normal lint).
3. Run `npm run lint`, `npm test`; record the 14 (or equivalent) cases in the ledger.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started.
- 2026-12-03 (build run 2): copied the boundaries block, test and fixtures (ledger). Added exact-pinned `eslint-plugin-boundaries` 7.4.4 and `eslint-import-resolver-typescript` 4.4.5 (both already used by the admin app; required by the brief). Moved `App.jsx` to `src/app/` so every file belongs to a layer; `src/styles` and `src/features` stay uncreated until a file exists. 19 boundary cases (3 more than the admin's, incl. tailwind) + message assertions.
- Gates: `npm run lint` pass; `npx vitest run tests/architecture tests/app.smoke.test.jsx --maxWorkers=2` 22/22 pass; `npm run build` pass; a stray `src/stray/a.js` was reported by lint (checked, then removed). Full suite: not run (scoped per testing plan).
- 2026-12-03 (orchestrator): PASSED on host full gate at 7cd023f (orchestrator, 2026-12-03): npm ci, lint, vitest 97 passed / 1 skipped, build (initial JS 69.6 kB gzip), Playwright smoke 2/2. Log `logs/host-gate-system-full-7cd023f.log`.
