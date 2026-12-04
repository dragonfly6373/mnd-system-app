// Administrative MFA reset (SYS-021) at desktop and phone width, on the second dev server (stubbed OIDC issuer, IAM cutover
// switch on). Strict stubs. Paths: reset with step-up (204), then a 409 (no authenticator / own identity). No page.reload()
// or page.goto after sign-in (the tokens live in memory).
import { axeViolations, dashboardSummaryResponse, expect, fail, meResponse, noSidewaysScroll, ok, openNav, test } from './support/backend.js';
import { stubIssuer } from './support/issuer-stub.js';

async function insideViewport(page, locator, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${what} has a box`).not.toBeNull();
  expect(box.x >= 0 && box.x + box.width <= viewport.width, `${what} is inside the viewport horizontally`).toBe(true);
  expect(box.y >= 0 && box.y + box.height <= viewport.height, `${what} is inside the viewport vertically`).toBe(true);
}
const click = async (page, locator, what) => { await insideViewport(page, locator, what); await locator.click(); };

test('MFA reset: step-up, server-confirmed reset, then a refused one', async ({ page, backend }, testInfo) => {
  await stubIssuer(page, { events: [], idToken: null });
  backend.on('GET /system/iam/me', ok(meResponse()));
  backend.on('GET /system/dashboard/summary', ok(dashboardSummaryResponse({ workflows: undefined })));
  const proofs = [];
  const stepUps = [];
  backend.on('POST /system/iam/identities/i-9/mfa-reset', (request) => {
    proofs.push(request.headers()['x-step-up-token'] ?? null);
    return proofs.length === 1 ? fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required') : { status: 204, body: '' };
  });
  backend.on('POST /system/iam/identities/i-1/mfa-reset', fail(409, 'CONFLICT', 'Use the self-service reset for your own authenticator'));
  backend.on('POST /auth/step-up/totp', async (request) => {
    stepUps.push(request.postDataJSON());
    return ok({ stepUpToken: 'proof-1', action: 'PLATFORM_ROLE_CHANGE', targetRef: 'mfa-reset:i-9', method: 'TOTP', expiresAt: '2099-01-01T00:00:00Z' });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue to sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Platform home', exact: true })).toBeVisible();
  await openNav(page, 'MFA reset');
  await expect(page.getByRole('heading', { level: 1, name: 'MFA reset', exact: true })).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the form').toEqual([]);

  await page.getByRole('textbox', { name: 'Identity ID (required)', exact: true }).fill('i-9');
  await click(page, page.getByRole('button', { name: 'Reset authenticator', exact: true }), 'the reset button');
  const confirm = page.getByRole('dialog', { name: "Reset this person's authenticator?" });
  await expect(confirm.getByText(/identity "i-9"/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('mfa-reset-confirm.png'), fullPage: true });
  await click(page, confirm.getByRole('button', { name: 'Reset authenticator', exact: true }), 'the confirm button');
  const stepUp = page.getByRole('dialog', { name: "Confirm it's you" });
  await click(page, stepUp.getByRole('button', { name: 'Use authenticator app', exact: true }), 'the authenticator button');
  await stepUp.getByLabel('Verification code').fill('123456');
  await click(page, stepUp.getByRole('button', { name: 'Verify', exact: true }), 'the verify button');
  await expect(page.getByText('Multi-factor authentication reset', { exact: true })).toBeVisible();
  expect(proofs).toEqual([null, 'proof-1']);
  expect(stepUps).toEqual([expect.objectContaining({ action: 'PLATFORM_ROLE_CHANGE', targetRef: 'mfa-reset:i-9' })]);
  const dismiss = page.getByRole('button', { name: 'Dismiss: Multi-factor authentication reset', exact: true });
  if (await dismiss.isVisible()) await dismiss.click(); // the toast may cover the form below on phone width

  await page.getByRole('textbox', { name: 'Identity ID (required)', exact: true }).fill('i-1');
  await click(page, page.getByRole('button', { name: 'Reset authenticator', exact: true }), 'the reset button again');
  await click(page, page.getByRole('dialog', { name: "Reset this person's authenticator?" }).getByRole('button', { name: 'Reset authenticator', exact: true }), 'the confirm button again');
  await expect(page.getByText(/this is your own identity/)).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the refusal').toEqual([]);
});
