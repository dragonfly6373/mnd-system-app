# Plan 4: Security and IAM Administration

## Outcome
Platform security administration for security administrators: MFA reset, machine client provisioning, cross-domain audit (platform roles stay in admin by ADR-002 = B), and the identity/lookup capabilities that need new backend routes.

## Sequence
| Task | Screen | Backend | Depends on | Gates |
| --- | --- | --- | --- | --- |
| SYS-021 | Administrative MFA reset | `POST /system/iam/identities/{id}/mfa-reset` | SYS-010 | [CUTOVER]; hosted here by ADR-002 sub-question 3 (admin TASK-035 moved here, user decision 2026-12-03 (ADR-002)); admin drops it |
| SYS-022 | Machine client provisioning and secret rotation (secret shown once) | `/system/iam/clients/**` | SYS-010 | [CUTOVER]; hosted here by ADR-002 sub-question 3 (admin TASK-036 moved here); admin drops it |
| SYS-023 | Platform roles, permissions editor, role audit | `/system/iam/platform-roles/**`, `/platform-permissions` | SYS-010 | not planned (admin TASK-032 stays in admin, ADR-002 = B) |
| SYS-024 | Identity lookup and MFA status | none | SYS-010 | [SR-05] |
| SYS-025 | Cross-domain audit trail | none | SYS-010 | [SR-11] |
| SYS-026 | Another person's sessions and trusted devices | none | SYS-010 | [SR-10]; deferred |
| SYS-027 | Platform staff invites | none | SYS-010 | [SR-09]; deferred |

## Dependencies and risks
- These are the highest-risk screens (privilege changes, one-time secrets). Each needs: confirm dialog naming the target, step-up, server-confirmed answer, no secret in any cache or log, an explicit security review note in the ledger.
- The IAM cutover (decision 25) gates every IAM-only route; before it the screens are `unavailable`.

## Exit criteria
- Each screen is verified against a stubbed IAM contract with strict stubs, including `STEP_UP_REQUIRED`, `403`, `409` and the one-time secret handling; live checks are [HOST].

## Change log
- 2026-12-03 (build run 2): ADR-002 = B recorded; SYS-021/SYS-022 briefs written in `tasks/backlog/` (gated on the IAM cutover, user decision 2026-12-03 (decision 25)); SYS-023 not planned.
