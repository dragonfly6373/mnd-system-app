// Test-only strict stubbed backend for Vitest. Every request must have an answer; an unanswered call throws
// with the method and path, so a test cannot pass by accident. Bodies follow the envelope `{ data, meta, errors }`.
// Never imported by app code. The browser twin is e2e/support/backend.js.
import { PLATFORM_PERMISSIONS } from './platform-permissions.js';

export const json = (status, data, errors = [], meta = null) =>
  new Response(JSON.stringify({ data, meta, errors }), { status, headers: { 'Content-Type': 'application/json' } });
export const ok = (data) => json(200, data);
/** An error envelope; `reason` is the stable refusal code some routes add to `errors[0]`. */
export const fail = (status, code, message, reason) => json(status, null, [reason ? { code, message, reason } : { code, message }]);
/** A list answer with the pagination `meta` the backend sends (`page` counts from 0). */
export const paged = (rows, total = rows.length, page = 0, limit = 20) => json(200, rows, [], { total, page, limit, cursor: null });

/** GET /iam/me body. Without MFA the platform grant list is empty (RULES §3). */
export const meResponse = ({ platformPermissions = PLATFORM_PERMISSIONS, mfaEnabled = true } = {}) => ({
  authIdentityId: 'i1',
  userId: 'u1',
  email: 'staff@example.test',
  phoneVerified: true,
  mfaEnabled,
  platformPermissions: mfaEnabled ? platformPermissions : [],
  stores: [],
});

/** A plain-text answer (GET /health has no envelope). */
export const text = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/plain' } });

/** GET /system/dashboard/summary body with every section; pass `sections` to override or null a section out. */
export const dashboardSummaryResponse = (sections = {}) => ({
  generatedAt: "2026-12-04T08:00:00Z",
  workflows: { failed: 2, running: 5, oldestFailedAt: "2026-12-03T21:30:00Z" },
  notifications: { failedLast24h: 0, pendingOlderThan1h: 3 },
  search: { activeVersionStatus: "ACTIVE", lastSyncError: null, lastSyncAt: "2026-12-04T07:55:00Z" },
  ...sections,
});

/**
 * `const stub = createStubBackend({ 'GET /system/dashboard/summary': ok({...}) })`; pass `stub.fetchImpl` to the API client.
 * A handler is a Response or a function `(request) => Response`. `stub.calls` lists "METHOD /path" (without base URL,
 * query and the /api prefix). `stub.fetchImpl` rejects for an unanswered call and `stub.unexpected` records it.
 */
export function createStubBackend(handlers = {}, { basePath = '/api' } = {}) {
  const table = new Map(Object.entries(handlers));
  const calls = [];
  const unexpected = [];
  const fetchImpl = async (input, init = {}) => {
    const request = input instanceof Request ? input : new Request(new URL(String(input), 'http://stub.test'), init);
    const path = new URL(request.url).pathname.replace(new RegExp(`^${basePath}`), '');
    const key = `${request.method.toUpperCase()} ${path}`;
    calls.push(key);
    const handler = table.get(key);
    if (!handler) {
      unexpected.push(key);
      throw new Error(`stub backend: no answer for ${key}`);
    }
    return typeof handler === 'function' ? handler(request) : handler.clone();
  };
  return {
    fetchImpl,
    calls,
    unexpected,
    on(key, handler) {
      table.set(key, handler);
      return this;
    },
  };
}
