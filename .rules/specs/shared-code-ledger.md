# Shared code ledger (ADR-001 D6: copy with provenance)

Every file copied from `/mnd-admin-webapp` gets one row. Fixes found here are reported to the user for the admin app; this repo never edits the sibling. Revisit a shared package at the end of Plan 02 (user decision 2026-12-03 (shared code)).

| This repo path | Admin source path | Admin commit | Adapted (what and why) | Task |
| --- | --- | --- | --- | --- |
| `jsconfig.json` | `jsconfig.json` | unknown (admin git metadata unreadable in the sandbox; copied from the working tree 2026-12-03) | none (aliases `@app`, `@common`, `@features` kept) | SYS-001 |
| `vite.config.js` | `vite.config.js` | unknown (as above) | removed the admin-only CORS request reference in a comment; vitest `include` also matches `tests/**/*.test.jsx` | SYS-001 |
| `eslint.config.js` | `eslint.config.js` | unknown (as above) | base only: recommended, react-hooks, UI-framework import ban; boundaries plugin, resolver and transport-module rule left for SYS-002/SYS-004 | SYS-001 |
| `.gitignore` | `.gitignore` | unknown (as above) | dropped the admin live-suite state entry | SYS-001 |
| `.env.example` | `.env.example` | unknown (as above) | kept `VITE_API_BASE_URL` and `API_PROXY_TARGET`; dropped OIDC and IAM-switch entries (they arrive with SYS-007/SYS-008) | SYS-001 |
| `playwright.config.js` | `playwright.config.js` | unknown (as above) | port 5299, traces off, no OIDC/IAM env, no live project | SYS-001 |
| `package.json` pins | `package.json` | unknown (as above) | exact pins for the subset needed now; `react`/`react-dom` 19.3.1 and `vite` 6.4.5 are the admin's installed versions (its ranges are `^19.1.0`, `^6.3.5`) | SYS-001 |
| `package-lock.json` | `package-lock.json` | unknown (as above) | seed only: `npm install` pruned it to this app's tree (a fresh resolve crashed npm 10.9.9 arborist with "edgesOut" on the peer set) | SYS-001 |
| `index.html` | `index.html` | unknown (as above) | title `MND System` | SYS-001 |
| `eslint.config.js` (boundaries block) | `eslint.config.js` | unknown (as above) | none beyond the SYS-001 base; message text trimmed (no plan link) | SYS-002 |
| `tests/architecture/boundaries.test.js`, `tests/architecture/fixture/**` | same paths | unknown (as above) | fixture features renamed `catalog`→`iam`, `oms`→`system`; added a `tailwindcss` violation and a message assertion | SYS-002 |
