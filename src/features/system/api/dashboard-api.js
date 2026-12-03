// GET /system/dashboard/summary (contract: specs/backend-contract-inventory.md R5). The backend returns only the sections
// the caller may read and omits the others; `403` means the caller holds none of the three codes. The server keeps no
// cache and answers `Cache-Control: private, max-age=30`.
import { createQueryKeys } from '@common/query/query-keys.js';

export const systemKeys = createQueryKeys('system');
export const dashboardSummaryKey = () => [...systemKeys.all, 'dashboard-summary'];

export const DASHBOARD_SUMMARY_PATH = '/system/dashboard/summary';

/** Permission codes behind each section (`workflows` is returned for read or operate; DashboardSummaryService.java:68-69). */
export const DASHBOARD_CODES = Object.freeze({
  workflows: Object.freeze(['platform.workflows.read', 'platform.workflows.operate']),
  notifications: Object.freeze(['platform.notifications.read']),
  search: Object.freeze(['platform.search.read']),
});

/**
 * @returns {Promise<{
 *   generatedAt: string,
 *   workflows?: { failed: number, running: number, oldestFailedAt: string|null },
 *   notifications?: { failedLast24h: number, pendingOlderThan1h: number },
 *   search?: { activeVersionStatus: string|null, lastSyncError: string|null, lastSyncAt: string|null },
 * }>}
 */
export async function fetchDashboardSummary(client, { signal } = {}) {
  const { data } = await client.get(DASHBOARD_SUMMARY_PATH, { signal });
  return data;
}

/** True when the grants include at least one code that unlocks a section. Without one the backend answers 403. */
export function hasDashboardAccess(platformCodes) {
  return Object.values(DASHBOARD_CODES).some((codes) => codes.some((code) => platformCodes.has(code)));
}
