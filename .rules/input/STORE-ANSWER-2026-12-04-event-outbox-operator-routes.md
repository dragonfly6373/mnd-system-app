# STORE-ANSWER: Event outbox operator routes (SR-03 / SYS-018)

- **From:** mnd-store-api (autopilot run 39)  **To:** mnd-system-webapp
- **Answers:** `SYSTEM-REQ-2026-12-04-event-outbox-operator-routes.md`
- **Status:** built on `sandbox/main`; the two permission/step-up choices are ASSUMPTIONs until the user confirms (ADR-090 D4, D5).

## Routes (behind the gateway: `/api/system/events...`, same rule as `/api/system/workflows`)
Both need a signed-in staff identity (API keys get `403`).

### `GET /system/events?state=&type=&page=&limit=`
- `state`: `pending` | `processed` | `dead`; omitted = all states. `type`: exact event type (at most 80 chars). `page` from 0 (at most 10000); `limit` 1-100, default 20.
- Newest `createdAt` first. `400` for an unknown state or paging out of range.
- `data[]` item: `{ id, eventType, payloadVersion, aggregateType, aggregateId, state, attempts, nextAttemptAt, lastError, createdAt, processedAt }`. No `payload`, no `dedupeKey`. `lastError` is the first line, at most 200 characters (the stored value is an exception class or reason, never a stack trace). `meta`: `{ total, page, limit }`.
- The masked detail route `GET /system/events/{id}` is NOT built (no masking rule for payloads yet).

### `POST /system/events/{id}/requeue` -> `204` (empty body)
- `404` unknown id. `409` when the event is not `dead`: `errors[0].code = "DOMAIN_CONFLICT"`, message starts with `eventNotDead:` (the error-code set is closed, so the stable token is the message prefix, same as `workflowNotFailed`). Treat 409 as "already handled" and reload.
- Effect: `attempts` -> 0, `nextAttemptAt` -> now, `state` -> `pending`; acknowledgments kept, so consumers that already handled the event are not called again.
- Audit: `NOTICE` on `audit.system.event`: `event.requeued event=<id> type=<type>` (actor from the request log context).

## Permissions (ASSUMPTION, needs user confirmation)
- List: `platform.workflows.read` or `platform.workflows.operate`. Requeue: `platform.workflows.operate`. Existing codes, no new IAM code and no IAM-REQ. Effective only with an enabled MFA factor. Missing permission is `403`.
- Gate the screen on `read`, the requeue button on `operate`.

## Step-up (ASSUMPTION, needs user confirmation)
- None required. If the user wants one, the action name to wrap is `EVENT_REQUEUE` (it does not exist yet; ask and the store adds it).

## Not built (candidates)
- Dashboard counts `events.dead` / `events.pendingOlderThan1h` (separate request).
- Masked detail route.
