# Plan 1: Foundation and Contract Discovery

## Outcome
Replace the copied starter with a governed, buildable foundation: correct package identity and scripts, enforced architecture boundaries, the shared SCSS foundation with design-sync, the API and query clients, test runners with strict stubbed backends and a single check command, and a verified inventory of the backend contracts the next plans rely on. Nothing here depends on ADR-002, the IAM cutover or any backend request.

## Sequence
| Task | Brief | Depends on | Gates |
| --- | --- | --- | --- |
| SYS-001 Fix the project scaffold and tooling | [brief](../tasks/backlog/SYS-001-fix-project-scaffold-and-tooling.md) | none | none |
| SYS-002 Enforce architecture boundaries | [brief](../tasks/backlog/SYS-002-enforce-architecture-boundaries.md) | SYS-001 | none |
| SYS-003 Copy the styling foundation and design-sync | [brief](../tasks/backlog/SYS-003-copy-styling-foundation-and-design-sync.md) | SYS-001, SYS-002 | none |
| SYS-004 Build the API and query clients | [brief](../tasks/backlog/SYS-004-build-api-and-query-clients.md) | SYS-002 | none |
| SYS-005 Build test foundations and gates | [brief](../tasks/backlog/SYS-005-build-test-foundations-and-gates.md) | SYS-002, SYS-004 | none |
| SYS-006 Verify the backend contract inventory | [brief](../tasks/backlog/SYS-006-verify-backend-contracts-inventory.md) | none (read-only; can run first) | none |

Recommended order: SYS-001 → SYS-002 → (SYS-003 ∥ SYS-004) → SYS-005; SYS-006 at any time, before SYS-007.

## Dependencies and risks
- Dependencies are installed only inside SYS-001/003/004/005 (exact pins from the admin `package.json`); a version missing from the registry is recorded and the nearest published version used, with a ledger note.
- Copying admin code (SYS-003/004/005) is governed by ADR-001 D6: record provenance in `specs/shared-code-ledger.md`.
- Risk: the admin foundation carries admin-specific names (store, "storefront theme"). Re-theme and rename only what the design plans require; keep token names stable to keep design-sync meaningful.

## Exit criteria
- `npm run check` (lint + test + build) passes on a clean checkout; the starter page and `src/style.css` are gone.
- A deliberate boundary violation fails lint and the architecture test.
- `design-sync` test passes; `npm run design:build` produces the static CSS.
- The API client passes the envelope/error/step-up/401 unit tests against a stubbed `fetch`.
- The contract inventory (SYS-006) has no unresolved "verify" marker that Plan 02 depends on.
