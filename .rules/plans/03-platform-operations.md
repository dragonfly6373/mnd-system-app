# Plan 3: Platform Operations

## Outcome
The platform home and the operational screens for system operators. Which screens are built here depends on [ADR-002](../adr/ADR-002-scope-split-with-admin-webapp.md): under the recommended option B only the screens no app hosts today are built; under A the existing admin screens are ported too. Briefs are written when the user answers ADR-002 (or selects a screen that does not depend on it).

## Sequence
| Task | Screen | Backend | Depends on | Gates |
| --- | --- | --- | --- | --- |
| SYS-011 | Platform home (dashboard summary) | `GET /system/dashboard/summary` | SYS-009 | none (new in every option except C) |
| SYS-012 | Workflows list, run, resume/cancel | `/system/workflows…` | SYS-009, SYS-010 | [ADR-002 = A] |
| SYS-013 | Notification log and providers | `/system/notifications…` | SYS-009 | [ADR-002 = A] |
| SYS-014 | Search indexes | `/system/search-indexes` | SYS-009 | [ADR-002 = A] |
| SYS-015 | Chat moderation | `/system/chat-reports…` | SYS-009, SYS-010 | [ADR-002 = A] |
| SYS-016 | UI defaults (system default layouts/views) | `/system/ui/**/default` | SYS-009, SYS-010 | [SR-07] for the zone list; typed names work without it |
| SYS-017 | Service health | `GET /health` | SYS-009, SYS-006 | decided in SYS-006 (page or footer chip) |
| SYS-018 | Event outbox operations | none today | SYS-009, SYS-010 | [SR-03] |
| SYS-019 | Cross-store publishable keys | `/stores/{storeId}/publishable-keys…` | SYS-010 | [SR-08] for a store picker; typed id works without it |
| SYS-020 | Local market, feedback, pricing platform screens | `/system/local-market/**`, `/system/feedback/**`, `/system/pricing/**` | SYS-009, SYS-010 | [ADR-002 = A] |

## Dependencies and risks
- Under B, SYS-012 to SYS-015, SYS-020 are not built (they stay in admin); their rows remain so a later answer A is plannable.
- Risk: duplicating a screen by accident. Before any SYS-0xx screen task starts, check the SAD host column and the admin route table (`git`-free read), and stop if the screen is `ADMIN` and ADR-002 is not answered.

## Exit criteria
- Each built screen has a route-table entry with its permission rule, a denial test, stubbed e2e with axe and no-sideways-scroll evidence, and server-confirmed writes.
- Every screen's backend call is in the SAD with a verified status; no call to an unverified route.
