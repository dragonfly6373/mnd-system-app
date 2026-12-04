# Tasks

Lifecycle folders: [`backlog/`](./backlog/) (not selected), [`active/`](./active/) (being executed), [`completed/`](./completed/) (archived). A task moves with `git mv`, only when the user selects it (backlog → active) or its acceptance criteria are verified (active → completed). IDs are `SYS-NNN` and never renumbered.

## User decisions
| # | Decision | Where | Outcome |
| --- | --- | --- | --- |
| 1 | Scope split with the admin app | [ADR-002](../adr/ADR-002-scope-split-with-admin-webapp.md) | **B**, and admin TASK-035/036 are hosted here as SYS-021/SYS-022 (user decision 2026-12-03 (ADR-002)). Sub-questions 1 (home shows the dashboard summary) and 2 (no cross-app links in v1): ASSUMPTION (needs user confirmation) |
| 2 | Token audience for a second web client | [ADR-001](../adr/ADR-001-system-webapp-architecture.md) D4 | **X2**: IAM adds audience `store-api`; own OIDC client (user decision 2026-12-03 (Q11)) |
| 3 | Shared code policy | ADR-001 D6 | **Copy with provenance**; revisit a shared package at the end of Plan 02 (user decision 2026-12-03 (shared code)) |
| 4 | Accept ADR-001 as written | ADR-001 | Accepted by autopilot default: ASSUMPTION (needs user confirmation) |
| 5 | Phase meaning of "needs SYSTEM-REQ" (write each request only when its task is selected) | SAD §18 | Accepted by autopilot default: ASSUMPTION (needs user confirmation) |
| 6 | `/iam/me` path (D4 = 1B), cutover switch wired (D5 = 2A), full sign-out with IAM end-session (D6 = 3B) | ADR-001 D7 amendment; SYS-040 to SYS-044 | Decided 2026-12-04 (user decisions 2026-12-04 (D4, D5, D6), `input/SYSTEM-DECISION-2026-12-04-iam-me-flag-signout.md`); built as SYS-040 (D5), SYS-041 (D4), SYS-042 (D6); review findings SYS-043 (StrictMode double start) and SYS-044 (401 after renewal race) |
| 7 | Operator MFA setup location (SR-02 = I1), the gateway routes `/api/auth/mfa/**` to mnd-iam-api | `input/SYSTEM-DECISION-2026-12-04-i1-mfa-enrollment-screen.md`; SYS-045 | Option 3 APPROVED 2026-12-04 (user decision 2026-12-04 (I1)): this app builds the setup screen on IAM's JSON routes; the gateway rule is host-side. I2 to I7 are IAM/store matters with no client change |

| 8 | IAM cutover rehearsal (B1), SYS-022 first (cutover Q5), access token to the APIs (Q3b) | `input/SYSTEM-DECISION-2026-12-04-b1-b3-info.md`, `input/SYSTEM-DECISION-2026-12-04-cutover-sys022-signin.md`, `input/IAM-NOTE-2026-12-04-cutover-rehearsal-checklist.md` | Rehearsal on `mnd-dev` now (host-only); SYS-022 is unblocked to build behind `VITE_IAM_ROUTES_LIVE` (default off); this app already sends the IAM access token (verified in run 15, SYS-022 ledger). |

No decision is open. SR-02 (operator MFA enrollment target) is RESOLVED by user decision 2026-12-04 (I1): option 3, this app builds the screen over `/api/auth/mfa/**` (SYS-045). Not open (decided elsewhere, quoted): one base URL/one token (user decision 2026-12-03 (decision 25)); refetch on focus, no polling (user decision 2026-12-04 (follow-up 6)); `platform.workflows.read` vs `operate` (follow-up 5).

## Master roadmap
| Plan | Tasks | Status |
| --- | --- | --- |
| [01 Foundation and contract discovery](../plans/01-foundation-and-contract-discovery.md) | SYS-001 to SYS-005 completed 2026-12-03 (epic E1 closed; PASSED on host full gate at 7cd023f (orchestrator, 2026-12-03)); SYS-006 completed 2026-12-03 (run 3) |
| [02 Identity and application shell](../plans/02-identity-and-application-shell.md) | SYS-007, SYS-008, SYS-009, SYS-010 | SYS-007 (stubbed scope), SYS-008, SYS-009 completed 2026-12-03 (run 3); SYS-010 completed 2026-12-04 (run 4, stubbed); epic E2 closed, host full gate green at `a84d419` (2026-12-04); live sign-in: SR-01 answered, D1 (refresh renewal, built run 6) and D2 (step-up gateway route, C-1 resolved) decided 2026-12-04 (C-1) |
| [03 Platform operations](../plans/03-platform-operations.md) | SYS-011 to SYS-020 | SYS-011, SYS-016 and SYS-017 completed 2026-12-04 (run 5, stubbed); SYS-019 completed 2026-12-04 (run 6, stubbed; store picker over SR-08 added in run 11); SYS-018 completed 2026-12-04 (run 9, stubbed, SR-03 answered; event outbox screen); SYS-045 (operator MFA setup screen, user decision 2026-12-04 (I1)) completed 2026-12-04 (run 12, stubbed; gateway rule and live check [HOST]); SYS-040 to SYS-044 completed 2026-12-04 (run 8; decisions D4/D5/D6 and two review findings, see decision 6; stubbed, live checks [HOST]); SYS-012 to SYS-015 and SYS-020 not planned (ADR-002 = B); others per plan |
| [04 Security and IAM administration](../plans/04-security-and-iam-administration.md) | SYS-021 to SYS-027 | SYS-022 completed 2026-12-05 (run 15, stubbed, behind `VITE_IAM_ROUTES_LIVE`); SYS-021 brief written (gated on the IAM cutover); the rest later |
| [05 Integration and readiness](../plans/05-integration-and-readiness.md) | SYS-031 to SYS-034 (SYS-035 not planned) | SYS-033 completed 2026-12-04 (run 10; image files and static tests, build/run checks [HOST]); others later |

### Gate legend
`[ADR-002]` (answered: B) · `[CUTOVER]` IAM cutover and the live gateway route `/api/system/iam/**` · `[AUD]` token-audience answer · `[SR-nn]` backend request (SAD §18) · `[HOST]` host-only live check.

### Epic list
| Epic | Tasks | Ready without any decision? |
| --- | --- | --- |
| E1 Scaffold, boundaries, styling, clients, tests | SYS-001 to SYS-005 | yes |
| E2 Contract discovery | SYS-006 | done (run 3) |
| E3 Identity and shell | SYS-007 to SYS-010 | SYS-007 to SYS-010 done (stubbed); live sign-in needs [AUD] [SR-01] [HOST] |
| E4 Platform operations | SYS-011 to SYS-020 | SYS-011, SYS-016, SYS-017, SYS-018 and SYS-019 done (stubbed); the rest per ADR-002/SR |
| E5 Security administration | SYS-021 to SYS-027 | no: [CUTOVER] and ADR-002 |
| E6 Readiness | SYS-031 to SYS-035 | SYS-033 done (files and static tests; image build [HOST]); the rest later |

### Recommended first task
**SYS-001 Fix the project scaffold and tooling** ([brief](./backlog/SYS-001-fix-project-scaffold-and-tooling.md)): it has no dependency or gate, and every other task builds on it. SYS-006 (read-only contract inventory) is a good parallel-safe alternative when no installs are wanted.

## Task brief format
Each brief is `SYS-NNN-kebab-title.md` with these sections (adapted from the admin app's briefs):
```markdown
# SYS-NNN: <title>

- **Status:** Proposed | Active | Completed (<date>) | Blocked (<reason>)
- **Priority:** P0 | P1 | P2 | P3
- **Plan:** <link>
- **Specification:** <SAD sections / ADRs>
- **Depends on:** <task IDs>
- **Gates:** <ADR-002, CUTOVER, AUD, SR-nn, HOST or none>
- **Copies from the admin app:** <paths, or none> (ADR-001 D6; record in specs/shared-code-ledger.md)

## Objective
## Scope / Non-scope
## Acceptance criteria
## Implementation steps
## Ledger
Decisions, blockers, SYSTEM-REQ filenames, verification evidence (commands and results), follow-ups. Dated lines, append only.
```
