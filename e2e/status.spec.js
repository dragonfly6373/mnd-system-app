// The footer service status chip (SYS-017) when the backend does not answer: the state is said in words, the page
// stays usable, and nothing overflows at desktop or phone width. Open the page before signing in.
import { axeViolations, expect, meResponse, noSidewaysScroll, ok, signInWithDevToken, test, text } from './support/backend.js';

test('status chip: a failing /health shows "Service not responding" without breaking the page', async ({ page, backend, foreignRequests }, testInfo) => {
  backend.on('GET /iam/me', ok(meResponse({ platformPermissions: ['platform.catalog.read'] })));
  backend.on('GET /health', text('unhealthy', 503));
  await page.goto('/');
  await signInWithDevToken(page);

  const footer = page.getByRole('contentinfo', { name: 'Application status' });
  await expect(footer.getByText('Service not responding')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Platform home' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('status-down.png'), fullPage: true });
  expect(await axeViolations(page), 'axe with the chip in the failing state').toEqual([]);
  expect(backend.allCalls.filter((call) => call === 'GET /health')).toHaveLength(1);
  expect(foreignRequests).toEqual([]);
});
