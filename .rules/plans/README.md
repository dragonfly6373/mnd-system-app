# Implementation Plans

Plans are sequenced to resolve foundations and unknowns before feature work. Each plan lists task IDs (`SYS-NNN`), dependencies and gates. Briefs live in [`../tasks/`](../tasks/); the master roadmap and the open user decisions are in [`../tasks/README.md`](../tasks/README.md); screens and routes are in [`../specs/02-1_SAD_System_Webapp.md`](../specs/02-1_SAD_System_Webapp.md).

| Order | Plan | Outcome | Briefs |
| --- | --- | --- | --- |
| 1 | [Foundation and contract discovery](./01-foundation-and-contract-discovery.md) | A clean, lint-enforced, tested, styled scaffold with API/query clients and a verified contract inventory | SYS-001 to SYS-005 done; SYS-006 open |
| 2 | [Identity and application shell](./02-identity-and-application-shell.md) | OIDC sign-in, session, permission model, route table, shell and step-up/MFA states | written (SYS-007 to SYS-010) |
| 3 | [Platform operations](./03-platform-operations.md) | Platform home and the operational screens (only new screens, ADR-002 = B) | not yet |
| 4 | [Security and IAM administration](./04-security-and-iam-administration.md) | MFA reset, client provisioning, roles/audit (MFA reset and clients hosted here), identity lookup | not yet |
| 5 | [Integration and readiness](./05-integration-and-readiness.md) | Recovery flows, live-stack verification, production image, readiness review, optional migration | not yet |

## Gates (used in every plan)
- **[ADR-002]**: answered (B) on 2026-12-03; kept only for history.
- **[CUTOVER]**: needs the IAM cutover (store E20-T02) and the live gateway route `/api/system/iam/**` (user decision 2026-12-03 (decision 25)). Stubbed work may proceed behind `iamRoutesLive()`.
- **[AUD]**: needs the IAM `store-api` audience setting and the client registration (ADR-001 D4 = X2, SR-01) for live sign-in against store-api.
- **[SR-nn]**: needs a backend request from the SAD register (§18) to be written, answered and documented.
- **[HOST]**: a check that only the user's host can run (live dev stack, real devices, phone codes).

## Rules for plan upkeep
A plan changes only when a task result changes its assumptions; record the change and date at the bottom of the plan. Never renumber a task ID.
