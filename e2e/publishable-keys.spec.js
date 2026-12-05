// Publishable keys (SYS-019) at desktop and phone width: pick a store with the searchable picker (SR-08), create a key through the step-up
// verification, see the token once, then revoke. Open the page before signing in; never goto or reload afterwards.
import { axeViolations, expect, meResponse, noSidewaysScroll, ok, fail, paged, signInWithDevToken, test } from './support/backend.js';

const TOKEN = 'pk_live_E2E_TOKEN_456';
const key = (over = {}) => ({ id: 'k1', redacted: 'pk_...abcd', title: 'Storefront', createdBy: 'u1', createdAt: '2026-12-01T08:00:00Z', lastUsedAt: null, revokedAt: null, salesChannelIds: ['c1'], ...over });

async function insideViewport(page, locator, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${what} has a box`).not.toBeNull();
  expect(box.x >= 0 && box.x + box.width <= viewport.width, `${what} is inside the viewport horizontally`).toBe(true);
  expect(box.y >= 0 && box.y + box.height <= viewport.height, `${what} is inside the viewport vertically`).toBe(true);
}

test('publishable keys: create with step-up, token shown once, revoke', async ({ page, backend, foreignRequests }, testInfo) => {
  let keys = [];
  const posts = [];
  backend.on('GET /iam/me', ok(meResponse()));
  backend.on('GET /system/stores', paged([{ id: 's1', name: 'Cafe Hoa', kind: 'standard', status: 'active' }]));
  backend.on('GET /stores/s1/publishable-keys', () => ok(keys));
  backend.on('POST /stores/s1/publishable-keys', (request) => {
    posts.push({ proof: request.headers()['x-step-up-token'] ?? null, body: JSON.parse(request.postData()) });
    if (posts.length === 1) return fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');
    keys = [key()];
    return ok({ ...key(), token: TOKEN });
  });
  backend.on('POST /auth/step-up/totp', ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: '2099-01-01T00:00:00Z' }));
  backend.on('DELETE /stores/s1/publishable-keys/k1', () => { keys = [key({ revokedAt: '2026-12-04T08:00:00Z' })]; return ok(keys[0]); });
  await page.goto('/security/publishable-keys');
  await signInWithDevToken(page);

  await expect(page.getByRole('heading', { level: 1, name: 'Publishable keys' })).toBeVisible();
  const picker = page.getByRole('combobox', { name: 'Store (required)', exact: true });
  await picker.fill('cafe');
  const option = page.getByRole('option', { name: /Cafe Hoa/ });
  await insideViewport(page, option, 'the store option');
  await option.click();
  await expect(page.getByText('Selected store:')).toBeVisible();
  await expect(page.getByText('This store has no publishable keys.')).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the empty key list').toEqual([]);

  await page.getByRole('textbox', { name: 'Key title (required)', exact: true }).fill('Storefront');
  await page.getByRole('textbox', { name: 'Sales channel IDs', exact: true }).fill('c1');
  await page.getByRole('button', { name: 'Create key', exact: true }).click();
  const confirm = page.getByRole('dialog', { name: 'Create a publishable key?' }).getByRole('button', { name: 'Create key', exact: true });
  await insideViewport(page, confirm, 'the create confirm button');
  await confirm.click();

  const stepUp = page.getByRole('dialog', { name: "Confirm it's you" });
  await stepUp.getByRole('button', { name: 'Use authenticator app', exact: true }).click();
  await stepUp.getByLabel('Verification code').fill('123456');
  const verify = stepUp.getByRole('button', { name: 'Verify', exact: true });
  await insideViewport(page, verify, 'the verify button');
  await verify.click();

  const secret = page.getByRole('dialog', { name: 'Copy the publishable key now' });
  await expect(secret.locator('input[readonly]')).toHaveValue(TOKEN);
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('publishable-keys-token.png'), fullPage: true });
  // Copy used to throw (useNotify misuse, SYS-045 follow-up); either toast proves the handler ran (clipboard permission varies).
  const copy = secret.getByRole('button', { name: /^Copy/ });
  await insideViewport(page, copy, 'the copy button');
  await copy.click();
  await expect(page.getByText(/^(Copied|Could not copy)$/)).toBeVisible();
  await secret.getByRole('checkbox', { name: 'I have stored it in a safe place' }).check();
  const done = secret.getByRole('button', { name: 'Done', exact: true });
  await insideViewport(page, done, 'the done button');
  await done.click();
  await expect(page.getByText(TOKEN)).toHaveCount(0);
  // The copy toast stays until dismissed and can cover the table's row actions (the Revoke button below); it is outside the
  // modal, so it can only be closed once the dialog is gone: close it like a person would.
  await page.getByRole('button', { name: /^Dismiss: (Copied|Could not copy)$/ }).click();
  await expect(page.getByText(/^(Copied|Could not copy)$/)).toHaveCount(0);
  expect(posts.map((p) => p.proof)).toEqual([null, 'proof-1']);
  expect(posts[1].body).toEqual({ title: 'Storefront', salesChannelIds: ['c1'] });

  const revoke = page.getByRole('button', { name: 'Revoke pk_...abcd', exact: true });
  await insideViewport(page, revoke, 'the revoke button');
  await revoke.click();
  const revokeConfirm = page.getByRole('dialog', { name: 'Revoke this key?' }).getByRole('button', { name: 'Revoke key', exact: true });
  await insideViewport(page, revokeConfirm, 'the revoke confirm button');
  await revokeConfirm.click();
  await expect(page.getByText('Key revoked')).toBeVisible();
  await expect(page.getByText('Revoked', { exact: true })).toBeVisible();
  expect(foreignRequests).toEqual([]);
});
