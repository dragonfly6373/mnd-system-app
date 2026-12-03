import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend, dashboardSummaryResponse, ok } from '@common/testing/stub-backend.js';
import { PLATFORM_PERMISSIONS } from '@common/testing/platform-permissions.js';
import { DASHBOARD_CODES, fetchDashboardSummary, hasDashboardAccess } from './dashboard-api.js';

describe('dashboard summary api', () => {
  it('reads GET /system/dashboard/summary through the shared client', async () => {
    const stub = createStubBackend({ 'GET /system/dashboard/summary': ok(dashboardSummaryResponse()) });
    const data = await fetchDashboardSummary(createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl }));
    expect(data.workflows.failed).toBe(2);
    expect(stub.calls).toEqual(['GET /system/dashboard/summary']);
  });

  it('knows which codes unlock a section; workflows accepts read or operate', () => {
    expect(hasDashboardAccess(new Set(['platform.workflows.read']))).toBe(true);
    expect(hasDashboardAccess(new Set(['platform.workflows.operate']))).toBe(true);
    expect(hasDashboardAccess(new Set(['platform.catalog.read']))).toBe(false);
    expect(hasDashboardAccess(new Set())).toBe(false);
  });

  it('only names real platform permission codes (typo guard)', () => {
    for (const code of Object.values(DASHBOARD_CODES).flat()) expect(PLATFORM_PERMISSIONS).toContain(code);
  });
});
