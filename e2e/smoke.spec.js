// Smoke check of the placeholder app at desktop and phone width: it renders, has no sideways scroll, passes axe
// (with colour contrast) and loads only from its own origin (fonts and icons are self-hosted). Stubbed backend, strict.
import { axeViolations, expect, noSidewaysScroll, test } from './support/backend.js';

test('smoke: the placeholder app renders from its own origin', async ({ page, backend, foreignRequests }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'mnd-system-webapp' })).toBeVisible();
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('smoke.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on the placeholder page').toEqual([]);
  expect(backend.calls, 'the placeholder makes no API call').toEqual([]);
  expect(foreignRequests).toEqual([]);
});
