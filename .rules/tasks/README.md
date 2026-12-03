# Tasks

Lifecycle folders: [`backlog/`](./backlog/) (not selected), [`active/`](./active/) (being executed), [`completed/`](./completed/) (archived). A task moves with `git mv`, only when the user selects it (backlog → active) or its acceptance criteria are verified (active → completed). IDs are `SYS-NNN` and never renumbered.

## Open user decisions
| # | Decision | Where | Blocks | Recommendation |
| --- | --- | --- | --- | --- |
| 1 | **Scope split with the admin app** (A all platform screens here, B only new platform operations here, C do not build this app) | [ADR-002](../adr/ADR-002-scope-split-with-admin-webapp.md) | Plan 03 screens marked [ADR-002 = A], SYS-023, SYS-035; hosting of SYS-021/022 | **B**, with a per-group move to A later by recorded decision |
| 2 | **Token audience for a second web client** (X1 share the admin client id, X2 IAM adds the fixed audience `store-api`, X3 store accepts a list) | [ADR-001](../adr/ADR-001-system-webapp-architecture.md) D4; IAM note 2026-12-04 (run 15) | live sign-in only (SYS-007 live part, SYS-032) | **X2** |
| 3 | **Shared code policy** (copy / copy with provenance / shared package) | ADR-001 D6 | nothing now; revisit at the end of Plan 02 | **Copy with provenance** |
| 4 | **Accept ADR-001** as written (stack = admin stack) | ADR-001 | formal status only | accept |
| 5 | **Phase meaning of "needs SYSTEM-REQ"**: write each request only when its task is selected | SAD §18 | nothing | as stated |

Not open (decided elsewhere, quoted): one base URL/one token (user decision 2026-12-03 (decision 25)); refetch on focus, no polling (user decision 2026-12-04 (follow-up 6)); `platform.workflows.read` vs `operate` (follow-up 5).

## Master roadmap
| Plan | Tasks | Status |
| --- | --- | --- |
| [01 Foundation and contract discovery](../plans/01-foundation-and-contract-discovery.md) | SYS-001, SYS-002, SYS-003, SYS-004, SYS-005, SYS-006 | briefs ready in `backlog/` |
| [02 Identity and application shell](../plans/02-identity-and-application-shell.md) | SYS-007, SYS-008, SYS-009, SYS-010 | briefs ready in `backlog/` |
| [03 Platform operations](../plans/03-platform-operations.md) | SYS-011 to SYS-020 | briefs after ADR-002 |
| [04 Security and IAM administration](../plans/04-security-and-iam-administration.md) | SYS-021 to SYS-027 | briefs after ADR-002 and the IAM cutover |
| [05 Integration and readiness](../plans/05-integration-and-readiness.md) | SYS-031 to SYS-035 | later |

### Gate legend
`[ADR-002]` scope split answer · `[CUTOVER]` IAM cutover and the live gateway route `/api/system/iam/**` · `[AUD]` token-audience answer · `[SR-nn]` backend request (SAD §18) · `[HOST]` host-only live check.

### Epic list
| Epic | Tasks | Ready without any decision? |
| --- | --- | --- |
| E1 Scaffold, boundaries, styling, clients, tests | SYS-001 to SYS-005 | yes |
| E2 Contract discovery | SYS-006 | yes (read-only) |
| E3 Identity and shell | SYS-007 to SYS-010 | yes with stubs; live sign-in needs [AUD] [SR-01] [HOST] |
| E4 Platform operations | SYS-011 to SYS-020 | SYS-011 yes; the rest per ADR-002/SR |
| E5 Security administration | SYS-021 to SYS-027 | no: [CUTOVER] and ADR-002 |
| E6 Readiness | SYS-031 to SYS-035 | SYS-033 yes after Plan 01; the rest later |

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
