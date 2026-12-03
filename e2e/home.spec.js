// The platform home (SYS-011) at desktop and phone width: the dashboard summary cards, Refresh, and the empty states.
// Open the page before signing in; never page.goto or reload afterwards (the token lives in memory).
import { axeViolations, dashboardSummaryResponse, expect, meResponse, noSidewaysScroll, ok, signInWithDevToken, test } from './support/backend.js';

test('home: summary cards, Refresh reads the summary again', async ({ page, backend, foreignRequests }, testInfo) => {
  let reads = 0;
  backend.on('GET /iam/me', ok(meResponse()));
  backend.on('GET /system/dashboard/summary', () => { reads += 1; return ok(dashboardSummaryResponse({ generatedAt: reads === 1 ? '2026-12-04T08:00:00Z' : '2026-12-06T09:30:00Z' })); });
  await page.goto('/');
  await signInWithDevToken(page);

  await expect(page.getByRole('heading', { level: 1, name: 'Platform home' })).toBeVisible();
  for (const name of ['Workflows', 'Notification delivery', 'Search']) await expect(page.getByRole('region', { name, exact: true })).toBeVisible();
  await expect(page.getByText('Updated at 4 Dec 2026')).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('home.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on the home summary').toEqual([]);

  const refresh = page.getByRole('button', { name: 'Refresh', exact: true });
  await refresh.scrollIntoViewIfNeeded();
  const box = await refresh.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x >= 0 && box.x + box.width <= viewport.width, 'Refresh is inside the viewport horizontally').toBe(true);
  await refresh.click();
  await expect(page.getByText('Updated at 6 Dec 2026')).toBeVisible();
  expect(backend.calls).toEqual(['GET /iam/me', 'GET /system/dashboard/summary', 'GET /system/dashboard/summary']);
  expect(foreignRequests).toEqual([]);
});

test('home: a person whose grants unlock no section sees the explanation and no summary call', async ({ page, backend }) => {
  backend.on('GET /iam/me', ok(meResponse({ platformPermissions: ['platform.catalog.read'] })));
  await page.goto('/');
  await signInWithDevToken(page);
  await expect(page.getByRole('heading', { level: 2, name: 'No operational summary for your access' })).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the empty home').toEqual([]);
  expect(backend.calls).toEqual(['GET /iam/me']);
});
