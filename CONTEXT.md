# mnd-system-webapp: session entry point

**What this is:** the planned platform operations control plane of the `com.mnd.store` platform (system operators, security administrators, IT): a React 19 + Vite SPA, JavaScript, custom SCSS with shared tokens, TanStack Query, permission-driven (`platform.*` codes, MFA), talking to the real backends through one base URL `/api`. A thin client: the backends own rules, money and identity.

**State (build run 5, 2026-12-04):** decisions recorded (ADR-002 = B, shared code = copy with provenance, token audience X2). Plans 01 and 02 are done (epics E1 and E2 closed; host FULL gate green at `a84d419`, Playwright 18/18). Sign-in, access model, shell, widgets and step-up are built against stubs. Plan 03: SYS-011 (platform home) and SYS-016 (UI defaults) are built against stubs; SYS-017 (service health chip in the footer) too; SYS-018 and SYS-019 wait for SR-03 and SR-08 (not filed); SYS-012 to SYS-015 and SYS-020 stay in the admin app. SR-01 is ANSWERED by IAM (`/contracts/iam-requests/processed/SYSTEM-REQ-2026-12-03-register-system-webapp-client.ANSWER.md`): `system-web` is registered, logout via `/connect/logout` with `id_token_hint` works. Two items are OPEN for the user (not decided): (1) token renewal with a rotating refresh token held in memory; (2) gateway routing of `/api/auth/step-up/**` to IAM at the cutover (C-1). Until answered keep the ASSUMPTIONs: no refresh, 10-minute sessions, step-up via `/api/auth/step-up*`. SR-02 (operator MFA enrollment page URL) is still pending. Note: `main` was rewritten outside the sandbox; old commit ids in ledgers no longer exist.

## Read in this order
1. [`.rules/RULES.md`](.rules/RULES.md): charter, invariants, styling, backend-API and `SYSTEM-REQ` rules, architecture boundaries, conventions, done checklist, commit format. **Mandatory.**
2. [`.rules/tasks/README.md`](.rules/tasks/README.md): master roadmap, open user decisions, task brief format.
3. [`.rules/plans/`](.rules/plans/README.md): phased plans (task IDs, dependencies, gates).
4. [`.rules/specs/02-1_SAD_System_Webapp.md`](.rules/specs/02-1_SAD_System_Webapp.md): screens and journeys mapped to real backend routes.
5. [`.rules/adr/`](.rules/adr/README.md): ADR-001 (architecture), ADR-002 (scope split with the admin app, Accepted = B).
6. [`.rules/input/PROCESSING-SUMMARY.md`](.rules/input/PROCESSING-SUMMARY.md): what became of the original architecture draft ([kept verbatim](.rules/input/CONTEXT-DRAFT.md)).

## Facts to keep in mind
- Real routes are `/system/...` (browser: `/api/system/...`), never `/api/v1/sys/*`. After the IAM cutover `/api/system/iam/**` reaches mnd-iam-api through the gateway (user decision 2026-12-03 (decision 25)).
- Backend docs: `.rules/backend-api/` (store-api) and `.rules/iam-api/` (IAM), read-only; source in `/mnd-store-api/src` and `/mnd-iam-api/src`. The sibling `/mnd-admin-webapp` is the read-only reference for conventions. Requests to the backends are `SYSTEM-REQ-*` files in `/contracts/backend-requests/` or `/contracts/iam-requests/`.
- Some platform screens already exist in `mnd-admin-webapp` and stay there (ADR-002 = B, user decision 2026-12-03 (ADR-002)): this app builds only NEW platform operations, plus admin's TASK-035/036 (here SYS-021/SYS-022, gated on the IAM cutover). Never build or duplicate an `ADMIN`-host screen.
- Never push. One task at a time. Update RULES.md when a task adds a convention.
