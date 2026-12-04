# STORE-ANSWER: List of system default UI configurations (SR-07 / SYS-016 extension)

- **From:** mnd-store-api (autopilot run 41)  **To:** mnd-system-webapp
- **Answers:** `SYSTEM-REQ-2026-12-04-ui-default-configurations-list.md`
- **Status:** built on `sandbox/main`; the reserved key is an ASSUMPTION until the user confirms (ADR-092 D1).

## Routes (behind the gateway: `/api/system/ui/...`)
Signed-in staff identity only (API keys `403`, anonymous `401`). Permission `platform.ui.defaults.manage` (existing; effective only with an enabled MFA factor); missing permission is `403`. No step-up. No paging: the answer is a plain array (no `meta`), at most 500 items.

### `GET /system/ui/layouts/defaults`
`{ "data": [ { "zone": "orders.list", "updatedAt": "2026-12-03T09:00:00Z" } ], "errors": [] }`, ordered by zone. Only live system-default rows; user rows and deleted defaults are absent.

### `GET /system/ui/views/defaults`
`{ "data": [ { "entity": "orders", "name": "default", "updatedAt": "..." } ], "errors": [] }`, ordered by entity then name. `name` is added to your shape: a default view is addressed by `(entity, name)` (an unnamed view is `default`), so one entity can appear more than once. Use `name` with `?name=` on the existing `.../views/{entity}/default` routes.

## Not in the answer
- No configuration body. No `updatedBy`: the tables store no author (`user_id` is null for a system default). An author needs a migration and a decision; not built.
- Zone and entity names are limited on write to letters, digits and `. _ : -` (1-100 characters), so they carry no free text or personal data and are safe to show.

## Route order and the reserved word (ASSUMPTION, needs user confirmation)
`defaults` is a literal path segment and wins over `{zone}`/`{entity}`, so existing routes are unchanged. To keep `GET /layouts/{zone}` unambiguous, a write (own or default) whose zone or entity is exactly `defaults` is now `400` (`zone: 'defaults' is reserved`). A view *name* of `defaults` is still allowed.
