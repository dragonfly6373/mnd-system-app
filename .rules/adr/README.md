# Architecture Decision Records (system web app)

ADRs record significant, durable choices. Status values: `Proposed`, `Accepted (<date>, <source>)`, `OPEN (needs user decision)`, `Superseded`. A decision made by the user is quoted as `user decision <date> (<id>)`. Backend decisions live in `../backend-api/adr/` and `../iam-api/adr/` (read-only).

| ADR | Decision | Status |
| --- | --- | --- |
| [ADR-001](./ADR-001-system-webapp-architecture.md) | Stack, boundaries, auth, base URL, permissions, shared-code policy with the admin app | Proposed (stage 3 of the setup run; stack items follow the admin ADR-001 accepted by the user on 2026-11-17) |
| [ADR-002](./ADR-002-scope-split-with-admin-webapp.md) | Which platform screens live in this app versus `mnd-admin-webapp` | Accepted (2026-12-03, user decision 2026-12-03 (ADR-002 = B)) |

## Writing an ADR
File name `ADR-NNN-kebab-title.md`. Sections: Status, Context, Options (when open), Decision, Consequences, Related. Update this index in the same commit. A rule in `RULES.md` that an ADR changes is edited in the same commit.
