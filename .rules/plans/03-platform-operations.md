# Plan 3: Platform Operations

## Outcome
The platform home and the operational screens for system operators. Per ADR-002 = B (user decision 2026-12-03 (ADR-002)) only the screens no app hosts today are built; the screens admin already ships stay there. Briefs are written when a task is selected.

## Sequence
| Task | Screen | Backend | Depends on | Gates |
| --- | --- | --- | --- | --- |
| SYS-011 | Platform home (dashboard summary) | `GET /system/dashboard/summary` | SYS-009 | none. Done 2026-12-04 (run 5, stubbed) |
| SYS-012 | Workflows list, run, resume/cancel | `/system/workflows…` | SYS-009, SYS-010 | not planned (stays in admin, ADR-002 = B) |
| SYS-013 | Notification log and providers | `/system/notifications…` | SYS-009 | not planned (stays in admin, ADR-002 = B) |
| SYS-014 | Search indexes | `/system/search-indexes` | SYS-009 | not planned (stays in admin, ADR-002 = B) |
| SYS-015 | Chat moderation | `/system/chat-reports…` | SYS-009, SYS-010 | not planned (stays in admin, ADR-002 = B) |
| SYS-016 | UI defaults (system default layouts/views) | `/system/ui/**/default` | SYS-009, SYS-010 | [SR-07] for the zone list; typed names work without it. Done 2026-12-04 (run 5, stubbed) |
| SYS-017 | Service health | `GET /health` | SYS-009, SYS-006 | decided in SYS-006 (footer chip). Done 2026-12-04 (run 5, stubbed) |
| SYS-018 | Event outbox operations | none today | SYS-009, SYS-010 | [SR-03] ANSWERED 2026-12-04 by the store (`input/STORE-ANSWER-2026-12-04-event-outbox-operator-routes.md`, store ADR-090); built 2026-12-04 (run 9), stubbed; completed |
| SYS-019 | Cross-store publishable keys | `/stores/{storeId}/publishable-keys…` | SYS-010 | [SR-08] for a store picker (answered). Built 2026-12-04 (run 6), stubbed; store picker added run 11; completed |
| SYS-020 | Local market, feedback, pricing platform screens | `/system/local-market/**`, `/system/feedback/**`, `/system/pricing/**` | SYS-009, SYS-010 | not planned (stays in admin, ADR-002 = B) |

## Dependencies and risks
- SYS-012 to SYS-015 and SYS-020 are not planned (they stay in admin by ADR-002 = B); the IDs are kept and never reused. A later recorded user decision may revive them.
- Risk: duplicating a screen by accident. Before any SYS-0xx screen task starts, check the SAD host column and the admin route table (`git`-free read), and stop if the screen is `ADMIN` (never duplicate it).

## Exit criteria
- Each built screen has a route-table entry with its permission rule, a denial test, stubbed e2e with axe and no-sideways-scroll evidence, and server-confirmed writes.
- Every screen's backend call is in the SAD with a verified status; no call to an unverified route.

## Change log
- 2026-12-03 (build run 2): ADR-002 = B recorded; the `[ADR-002 = A]` branches removed.
