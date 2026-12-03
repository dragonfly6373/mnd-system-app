# mnd-system-webapp: session entry point

**What this is:** the planned platform operations control plane of the `com.mnd.store` platform (system operators, security administrators, IT): a React 19 + Vite SPA, JavaScript, custom SCSS with shared tokens, TanStack Query, permission-driven (`platform.*` codes, MFA), talking to the real backends through one base URL `/api`. A thin client: the backends own rules, money and identity.

**State (build run 4, 2026-12-04):** decisions recorded (ADR-002 = B, shared code = copy with provenance, token audience X2). Plan 01 is done (SYS-001 to SYS-006; the verified route list is `.rules/specs/backend-contract-inventory.md`). Plan 02 is built up to SYS-009 against stubs: OIDC sign-in with an in-memory access token (MFA and device steps are issuer pages), access model and route table, application shell and widgets. SYS-010 (step-up dialog, one-time-secret dialog) is done against stubs, which closes epic E2 (Plan 02). Next: Plan 03 (SYS-011 onwards). The live sign-in waits for SR-01 (`/contracts/iam-requests/SYSTEM-REQ-2026-12-03-register-system-webapp-client.md`) and the host.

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
