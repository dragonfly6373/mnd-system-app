# SYS-001: Fix the project scaffold and tooling

- **Status:** Active (build run 2, 2026-12-03; autopilot approved)
- **Priority:** P0
- **Plan:** [Foundation and contract discovery](../../plans/01-foundation-and-contract-discovery.md)
- **Specification:** [ADR-001](../../adr/ADR-001-system-webapp-architecture.md) D1; `RULES.md` §3, §8
- **Depends on:** none
- **Gates:** none
- **Copies from the admin app:** `package.json` pins and scripts shape, `vite.config.js`, `jsconfig.json`, `eslint.config.js` (base only; boundaries come in SYS-002), `.gitignore`, `.env.example`, `index.html` (`lang="en"`)

## Objective
Turn the copied starter into a correctly named, runnable project with the scripts and tooling every later task expects, without adding features.

## Scope / Non-scope
- In: `package.json` identity and scripts, dependency install with exact pins, Vite config (aliases from `jsconfig.json`, `/api` dev proxy, watch ignore for `.rules/`), ESLint flat config (recommended + react-hooks + UI-framework import ban), Vitest config, Playwright install config skeleton, `.env.example`, `README.md`, removal of the starter page and `src/style.css`, a placeholder `App` that renders a neutral "mnd-system-webapp" page.
- Out: boundaries rules (SYS-002), SCSS foundation (SYS-003), API client (SYS-004), test harness beyond a smoke test (SYS-005), any feature.

## Acceptance criteria
- `package.json`: `name` is `mnd-system-webapp`; scripts `dev`, `build`, `preview`, `lint`, `test`, `test:watch`, `test:e2e`, `design:build`/`design:watch` placeholders may wait for SYS-003; dependencies pinned exactly (versions taken from the admin `package.json` at that time, availability checked).
- `npm run lint`, `npm test` (one smoke test rendering the placeholder app) and `npm run build` pass.
- No reference to "admin", "storefront" or Tailwind remains in `src/`, `index.html` or `package.json` besides intentional sibling references in docs.
- `vite.config.js` proxies `^/api(/|$)` to `API_PROXY_TARGET` (default `http://localhost:8081`) with the `/api` prefix stripped, and ignores `**/.rules/**` in the watcher (a symlink loop crashed the admin dev server once; `.rules/backend-api` and `.rules/iam-api` are symlinks).
- `README.md` states what the app is, the commands, and points to `CONTEXT.md`.
- `RULES.md` §3 table is updated to the new state.

## Implementation steps
1. Read the admin files named above; copy and adapt (record each in `specs/shared-code-ledger.md`, created here with the table header from ADR-001 D6).
2. Edit `package.json`; run `npm install` (allowed in this task); commit the lockfile.
3. Replace `src/App.jsx`, delete `src/style.css`; keep `src/main.jsx` minimal (styles import arrives with SYS-003).
4. Add ESLint, Vitest and `jsconfig.json`; add the smoke test.
5. Run the three gates; update RULES §3 and this ledger.

## Ledger
- 2026-12-03 (setup run 1): brief written. Nothing started. Baseline: `package.json` name `mnd-admin-webapp`, scripts `dev/build/preview` only, deps `react`, `react-dom`, `vite`.
