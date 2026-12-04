// UI defaults (SYS-016) at desktop and phone width: open a listed zone (SR-07) and a typed one, save it as the system default after the
// confirmation, then remove it. Open the page before signing in; never goto or reload afterwards.
import { axeViolations, expect, meResponse, noSidewaysScroll, ok, signInWithDevToken, test } from './support/backend.js';

const view = { key: 'orders.list', name: null, source: 'system', configuration: { columns: ['id'] }, updatedAt: '2026-12-04T08:00:00Z' };

async function insideViewport(page, locator, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${what} has a box`).not.toBeNull();
  expect(box.x >= 0 && box.x + box.width <= viewport.width, `${what} is inside the viewport horizontally`).toBe(true);
  expect(box.y >= 0 && box.y + box.height <= viewport.height, `${what} is inside the viewport vertically`).toBe(true);
}

test('ui defaults: load a zone, save the system default, remove it', async ({ page, backend, foreignRequests }, testInfo) => {
  let saved;
  backend.on('GET /iam/me', ok(meResponse()));
  backend.on('GET /system/ui/layouts/defaults', ok([{ zone: 'orders.list', updatedAt: '2026-12-04T08:00:00Z' }]));
  backend.on('GET /system/ui/layouts/orders.list', ok(view));
  backend.on('PUT /system/ui/layouts/orders.list/default', (request) => { saved = JSON.parse(request.postData()); return ok(view); });
  backend.on('DELETE /system/ui/layouts/orders.list/default', ok(null));
  await page.goto('/ui-defaults');
  await signInWithDevToken(page);

  await expect(page.getByRole('heading', { level: 1, name: 'UI defaults' })).toBeVisible();
  const open = page.getByRole('button', { name: 'Open orders.list', exact: true });
  await expect(open).toBeVisible();
  await insideViewport(page, open, 'the open button of the listed zone');
  await open.click();
  await expect(page.getByRole('textbox', { name: 'Zone (required)', exact: true })).toHaveValue('orders.list');
  const field = page.getByLabel('Configuration (JSON object)');
  await expect(field).toHaveValue(/columns/);
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('ui-defaults.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on the UI defaults editor').toEqual([]);

  await field.fill('{"columns":["id","total"]}');
  await page.getByRole('button', { name: 'Save as system default', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Save as system default?' });
  const confirm = dialog.getByRole('button', { name: 'Save as system default', exact: true });
  await insideViewport(page, confirm, 'the confirm button');
  expect(saved, 'nothing is sent before the confirmation').toBeUndefined();
  await confirm.click();
  await expect(page.getByText('System default saved')).toBeVisible();
  expect(saved).toEqual({ configuration: { columns: ['id', 'total'] } });

  await page.getByRole('button', { name: 'Remove system default', exact: true }).click();
  const removeDialog = page.getByRole('dialog', { name: 'Remove the system default?' });
  const removeConfirm = removeDialog.getByRole('button', { name: 'Remove system default', exact: true });
  await insideViewport(page, removeConfirm, 'the remove confirm button');
  await removeConfirm.click();
  await expect(page.getByText('System default removed')).toBeVisible();
  // The list of defaults reloads after each write (timing of those reads is not part of this check).
  expect(backend.calls.filter((call, index) => call !== 'GET /system/ui/layouts/defaults' || index === 1)).toEqual(['GET /iam/me', 'GET /system/ui/layouts/defaults', 'GET /system/ui/layouts/orders.list', 'PUT /system/ui/layouts/orders.list/default', 'DELETE /system/ui/layouts/orders.list/default']);
  expect(foreignRequests).toEqual([]);
});
