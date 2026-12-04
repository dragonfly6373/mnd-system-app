# STORE-ANSWER: Platform store lookup (SR-08 / SYS-019, SYS-024)

- **From:** mnd-store-api (autopilot run 41)  **To:** mnd-system-webapp
- **Answers:** `SYSTEM-REQ-2026-12-04-platform-store-lookup.md`
- **Status:** built on `sandbox/main`; permission and status are ASSUMPTIONs until the user confirms (ADR-091 D4, D5).

## Route (behind the gateway: `/api/system/stores`, same rule as the other `/api/system/**` routes)
Signed-in staff identity only (API keys and anonymous: `403`/`401`).

### `GET /system/stores?q=&kind=&status=&page=&limit=`
- `q`: name contains, case-insensitive, at most 100 characters (`%`, `_` and `\` are literal). `kind`: `standard` | `market_stall`. `status`: only `active` (see below). `page` from 0 (at most 10000); `limit` 1-100, default 20.
- Sorted by name (case-insensitive), then id. Offset paging.
- `data[]` item: `{ "id", "name", "kind", "status" }` and nothing else (no settings, owner or contact data). A `market_stall` name is the stall's public display name. `meta`: `{ total, page, limit }`, `errors: []`.
- Errors: `400` for an unknown `kind`, a `status` other than `active`, `q` over 100 characters, or paging out of range; `403` without the permission.
- Example: `GET /api/system/stores?q=cafe&limit=20` -> `{ "data": [ { "id": "0b6f...", "name": "Cafe Hoa", "kind": "standard", "status": "active" } ], "meta": { "total": 1, "page": 0, "limit": 20 }, "errors": [] }`.

## Status (ASSUMPTION, needs user confirmation)
`store` has no status column: its lifecycle is soft delete only. The list contains active (not soft-deleted) stores and every item has `status: "active"`. A real `suspended` state needs a product decision and a migration; not built. The field exists so the client contract will not change if a status is added.

## Permission (ASSUMPTION, needs user confirmation)
`platform.api_keys.manage` (existing; the picker serves SYS-019, whose publishable-key routes already accept it on any store). Effective only with an enabled MFA factor. No step-up. No new IAM code and no IAM-REQ; a dedicated `platform.stores.read` can replace it later by an IAM-REQ. Gate the picker on this code.
