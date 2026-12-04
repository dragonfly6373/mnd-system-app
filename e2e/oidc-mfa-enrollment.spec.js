// Operator MFA setup (SYS-045, user decision 2026-12-04 (I1)) at desktop and phone width, on the second dev server (stubbed
// OIDC issuer, IAM cutover switch on). Strict stubs: the three /api/auth/mfa routes answer only what a spec sets.
// The stubbed issuer is the one foreign origin here, so the `foreignRequests` fixture is not used. Paths: sign in, set up, wrong code, 409. No page.reload() or page.goto after sign-in (the tokens live in memory).
import { axeViolations, expect, fail, meResponse, noSidewaysScroll, ok, test } from './support/backend.js';
import { stubIssuer } from './support/issuer-stub.js';

const SECRET = 'JBSWY3DPEHPK3PXP';
const URI = `otpauth://totp/i1?secret=${SECRET}`;
const CODES = ['rc-1111-aaaa', 'rc-2222-bbbb'];
const created = (body) => ({ status: 201, contentType: 'application/json', body: JSON.stringify({ data: body, meta: null, errors: [] }) });

async function insideViewport(page, locator, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${what} has a box`).not.toBeNull();
  expect(box.x >= 0 && box.x + box.width <= viewport.width, `${what} is inside the viewport horizontally`).toBe(true);
  expect(box.y >= 0 && box.y + box.height <= viewport.height, `${what} is inside the viewport vertically`).toBe(true);
}
const click = async (page, locator, what) => { await insideViewport(page, locator, what); await locator.click(); };

/** Signs in through the stubbed issuer as a person without a factor; the app lands on the home page, whose call to action
 * (RequireAccess redirects only routes that need a platform grant; no automatic redirect here, run 13) opens the MFA setup page. */
async function signInWithoutFactor(page, backend, { mfaEnabled = false } = {}) {
  const log = { events: [], idToken: null };
  await stubIssuer(page, log);
  backend.on('GET /system/iam/me', ok(meResponse({ mfaEnabled })));
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue to sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Platform home', exact: true })).toBeVisible();
  const cta = page.getByRole('link', { name: 'Set up multi-factor authentication', exact: true });
  await expect(cta).toBeVisible();
  await click(page, cta, 'the set up call to action');
  await expect(page.getByRole('heading', { level: 1, name: 'Multi-factor authentication', exact: true })).toBeVisible();
  return log;
}

test('MFA setup: set up, confirm a code, save the recovery codes once, sign in again', async ({ page, backend }, testInfo) => {
  const log = await signInWithoutFactor(page, backend);
  const bodies = [];
  backend.on('POST /auth/mfa/enrollment', created({ factorId: 'f1', secret: SECRET, otpauthUri: URI, expiresAt: '2099-01-01T00:10:00Z' }));
  backend.on('POST /auth/mfa/enrollment/confirmation', async (request) => {
    bodies.push(request.postDataJSON());
    return ok({ factorId: 'f1', codes: CODES });
  });

  await click(page, page.getByRole('button', { name: 'Start setup', exact: true }), 'the start button');
  await expect(page.getByRole('heading', { level: 2, name: 'Add the account to your authenticator app', exact: true })).toBeVisible();
  await expect(page.getByLabel('Setup key', { exact: true })).toHaveText('JBSW Y3DP EHPK 3PXP');
  await expect(page.getByRole('link', { name: 'Open in authenticator app', exact: true })).toHaveAttribute('href', URI);
  const qr = page.getByRole('img', { name: 'QR code for the authenticator app setup', exact: true });
  await expect(qr).toBeVisible();
  await expect.poll(() => qr.evaluate((image) => image.complete && image.naturalWidth > 0), { message: 'the QR image is drawn' }).toBe(true);
  expect(await qr.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
  await noSidewaysScroll(page);
  expect(await axeViolations(page)).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('mfa-scan.png') });

  const code = page.getByLabel('Code from your authenticator app', { exact: false });
  await code.fill('123456');
  await click(page, page.getByRole('button', { name: 'Confirm code', exact: true }), 'the confirm button');

  await expect(page.getByRole('heading', { level: 2, name: 'Save your recovery codes', exact: true })).toBeVisible();
  for (const recovery of CODES) await expect(page.getByText(recovery, { exact: true })).toBeVisible();
  await expect(page.getByLabel('Setup key', { exact: true })).toHaveCount(0);
  const next = page.getByRole('button', { name: 'Continue', exact: true });
  await expect(next).toBeDisabled();
  await click(page, page.getByRole('button', { name: 'Download as .txt', exact: true }), 'the download button');
  await click(page, page.getByRole('checkbox', { name: 'I have saved them', exact: true }), 'the saved checkbox');
  await expect(next).toBeEnabled();
  await noSidewaysScroll(page);
  expect(await axeViolations(page)).toEqual([]);
  await click(page, next, 'the continue button');

  await expect(page.getByRole('heading', { level: 2, name: 'Multi-factor authentication is on', exact: true })).toBeVisible();
  await expect(page.getByText('Sign in again. Sign out of this app first, then sign in; you will be asked for your authenticator code.', { exact: true })).toBeVisible();
  await expect(page.getByText(CODES[0])).toHaveCount(0);
  expect(bodies).toEqual([{ factorId: 'f1', code: '123456' }]);

  await click(page, page.getByRole('button', { name: 'Sign out and sign in again', exact: true }), 'the sign out button');
  // The session ends locally first; the revocation and the end-session redirect follow, so wait for the request itself.
  await expect.poll(() => log.events.map((event) => event.what), { message: 'the end-session redirect is sent' }).toContain('end-session');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in', exact: true })).toBeVisible();
  expect(backend.calls.filter((call) => call.includes('/auth/mfa'))).toEqual(['POST /auth/mfa/enrollment', 'POST /auth/mfa/enrollment/confirmation']);
});

test('MFA setup: a wrong code is explained and the setup stays open', async ({ page, backend }) => {
  await signInWithoutFactor(page, backend);
  let attempts = 0;
  backend.on('POST /auth/mfa/enrollment', created({ factorId: 'f1', secret: SECRET, otpauthUri: URI, expiresAt: '2099-01-01T00:10:00Z' }));
  backend.on('POST /auth/mfa/enrollment/confirmation', () => { attempts += 1; return fail(401, 'UNAUTHORIZED', 'MFA verification failed'); });

  await click(page, page.getByRole('button', { name: 'Start setup', exact: true }), 'the start button');
  await page.getByLabel('Code from your authenticator app', { exact: false }).fill('000000');
  await click(page, page.getByRole('button', { name: 'Confirm code', exact: true }), 'the confirm button');
  await expect(page.getByRole('alert').getByText('That code was not accepted', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Setup key', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Code from your authenticator app', { exact: false })).toHaveValue('');
  await noSidewaysScroll(page);
  expect(await axeViolations(page)).toEqual([]);
  // One request only: a 401 is the answer, not a dead session (no renewal, no retry), and the person stays signed in.
  expect(attempts).toBe(1);
  await expect(page.getByRole('heading', { level: 1, name: 'Multi-factor authentication', exact: true })).toBeVisible();
});

test('MFA setup: a factor already enabled (409) explains it and offers the sign-in again step', async ({ page, backend }) => {
  await signInWithoutFactor(page, backend);
  backend.on('POST /auth/mfa/enrollment', fail(409, 'DOMAIN_CONFLICT', 'An MFA factor is already enabled'));

  await click(page, page.getByRole('button', { name: 'Start setup', exact: true }), 'the start button');
  await expect(page.getByRole('heading', { level: 2, name: 'Multi-factor authentication is already enabled', exact: true })).toBeVisible();
  await insideViewport(page, page.getByRole('button', { name: 'Sign out and sign in again', exact: true }), 'the sign out button');
  await expect(page.getByLabel('Code from your authenticator app', { exact: false })).toHaveCount(0);
  await noSidewaysScroll(page);
  expect(await axeViolations(page)).toEqual([]);
});
