# Backlog

Task briefs not yet selected for execution. A task moves to `../active/` only when the user selects it; it moves to `../completed/` only after its acceptance criteria are met and verified (`RULES.md` §5). File name: `SYS-NNN-kebab-title.md`.
- 2026-12-04 (run 6): SR-03 FILED as `/contracts/backend-requests/SYSTEM-REQ-2026-12-04-event-outbox-operator-routes.md` (list + requeue dead events, permission and audit open). SYS-018 stays unbuilt until the store answers.
- 2026-12-04 (run 9): SR-03 ANSWERED by the store (run 39, ADR-090, `input/STORE-ANSWER-2026-12-04-event-outbox-operator-routes.md`): `GET /system/events`, `POST /system/events/{id}/requeue` (204; 404; 409 `DOMAIN_CONFLICT` prefix `eventNotDead:`). Screen gated on `platform.workflows.read`/`operate`, requeue on `operate`, no step-up (store ASSUMPTIONs ADR-090 D4/D5). No detail route, no dashboard counts. SYS-018 unblocked.
