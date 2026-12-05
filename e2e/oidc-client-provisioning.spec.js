// Client provisioning (SYS-022, user decision 2026-12-04 (cutover Q5)) at desktop and phone width, on the second dev server
// (stubbed OIDC issuer, IAM cutover switch on). Strict stubs. Paths: register a service client (step-up, secret once, 409),
// register a Mini App client, rotate a secret. No page.reload() or page.goto after sign-in (the tokens live in memory).
import { axeViolations, dashboardSummaryResponse, expect, fail, meResponse, noSidewaysScroll, ok, openNav, test } from './support/backend.js';
import { stubIssuer } from './support/issuer-stub.js';

const SECRET = 'cs_E2E_SECRET_789';
const created = (body) => ({ status: 201, contentType: 'application/json', body: JSON.stringify({ data: body, meta: null, errors: [] }) });
const proof = (target) => ok({ stepUpToken: 'proof-1', action: 'PLATFORM_ROLE_CHANGE', targetRef: target, method: 'TOTP', expiresAt: '2099-01-01T00:00:00Z' });

async function insideViewport(page, locator, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${what} has a box`).not.toBeNull();
  expect(box.x >= 0 && box.x + box.width <= viewport.width, `${what} is inside the viewport horizontally`).toBe(true);
  expect(box.y >= 0 && box.y + box.height <= viewport.height, `${what} is inside the viewport vertically`).toBe(true);
}
const click = async (page, locator, what) => { await insideViewport(page, locator, what); await locator.click(); };

async function signInAndOpen(page, backend) {
  await stubIssuer(page, { events: [], idToken: null });
  backend.on('GET /system/iam/me', ok(meResponse()));
  backend.on('GET /system/dashboard/summary', ok(dashboardSummaryResponse({ workflows: undefined })));
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue to sign in', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Platform home', exact: true })).toBeVisible();
  await openNav(page, 'Client provisioning');
  await expect(page.getByRole('heading', { level: 1, name: 'Client provisioning', exact: true })).toBeVisible();
}

async function verify(page, what) {
  const stepUp = page.getByRole('dialog', { name: "Confirm it's you" });
  await click(page, stepUp.getByRole('button', { name: 'Use authenticator app', exact: true }), `${what}: the authenticator button`);
  await stepUp.getByLabel('Verification code').fill('123456');
  await click(page, stepUp.getByRole('button', { name: 'Verify', exact: true }), `${what}: the verify button`);
}

test('client provisioning: service client with step-up, secret shown once, then a taken id', async ({ page, backend }, testInfo) => {
  await signInAndOpen(page, backend);
  const posts = [];
  const stepUps = [];
  backend.on('POST /system/iam/clients/service', async (request) => {
    const body = request.postDataJSON();
    posts.push({ proof: request.headers()['x-step-up-token'] ?? null, body });
    if (body.clientId === 'taken-id') return fail(409, 'CONFLICT', 'A client with this id already exists');
    return posts.length === 1 ? fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required') : created({ clientId: 'store-api', clientSecret: SECRET });
  });
  backend.on('POST /auth/step-up/totp', async (request) => { stepUps.push(request.postDataJSON()); return proof('client:store-api'); });

  await expect(page.getByRole('tab', { name: 'Register a service client', exact: true })).toHaveAttribute('aria-selected', 'true');
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the empty forms').toEqual([]);
  await page.getByRole('textbox', { name: 'Service client ID (required)', exact: true }).fill('store-api');
  await page.getByRole('checkbox', { name: 'Write the store directory', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Consume step-up proofs', exact: true }).check();
  await click(page, page.getByRole('button', { name: 'Register service client', exact: true }), 'the register button');
  const confirm = page.getByRole('dialog', { name: 'Register this service client?' });
  await click(page, confirm.getByRole('button', { name: 'Register client', exact: true }), 'the confirm button');
  await verify(page, 'service');

  const secret = page.getByRole('dialog', { name: 'Copy the client secret now' });
  await expect(secret.getByRole('textbox', { name: /^Client secret of / })).toHaveValue(SECRET);
  await expect(secret.getByText('It will not be shown again and cannot be read back.', { exact: false })).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the secret dialog').toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('client-secret.png'), fullPage: true });
  await click(page, secret.getByRole('button', { name: /^Copy client secret of / }), 'the copy button');
  await expect(page.getByText(/^(Copied|Could not copy)$/)).toBeVisible();
  await secret.getByRole('checkbox', { name: 'I have stored it in a safe place', exact: true }).check();
  await click(page, secret.getByRole('button', { name: 'Done', exact: true }), 'the done button');
  await expect(page.getByText(SECRET)).toHaveCount(0);
  await page.getByRole('button', { name: /^Dismiss: (Copied|Could not copy)$/ }).click();
  expect(posts.map((p) => p.proof)).toEqual([null, 'proof-1']);
  expect(posts[1].body).toEqual({ clientId: 'store-api', scopes: ['iam.store_directory.write', 'iam.step_up.consume'] });
  expect(stepUps).toEqual([expect.objectContaining({ action: 'PLATFORM_ROLE_CHANGE', targetRef: 'client:store-api' })]);

  // A taken id is explained and no secret appears.
  await page.getByRole('textbox', { name: 'Service client ID (required)', exact: true }).fill('taken-id');
  await page.getByRole('checkbox', { name: 'Resolve Zalo locations', exact: true }).check();
  await click(page, page.getByRole('button', { name: 'Register service client', exact: true }), 'the register button again');
  await click(page, page.getByRole('dialog', { name: 'Register this service client?' }).getByRole('button', { name: 'Register client', exact: true }), 'the confirm button again');
  await expect(page.getByText(/A client with this ID already exists/)).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Copy the client secret now' })).toHaveCount(0);
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the conflict').toEqual([]);
});

test('client provisioning: Mini App client (no secret) and secret rotation', async ({ page, backend }) => {
  await signInAndOpen(page, backend);
  const rotations = [];
  backend.on('POST /system/iam/clients/mini-app', created({ clientId: 'mini-1' }));
  backend.on('POST /system/iam/clients/store-api/secret', async (request) => {
    rotations.push(request.headers()['x-step-up-token'] ?? null);
    return rotations.length === 1 ? fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required') : ok({ clientId: 'store-api', clientSecret: SECRET });
  });
  backend.on('POST /auth/step-up/totp', proof('client:store-api'));

  await click(page, page.getByRole('tab', { name: 'Register a Mini App client', exact: true }), 'the Mini App tab');
  await page.getByRole('textbox', { name: 'Mini App client ID (required)', exact: true }).fill('mini-1');
  await click(page, page.getByRole('button', { name: 'Register Mini App client', exact: true }), 'the Mini App register button');
  await click(page, page.getByRole('dialog', { name: 'Register this Mini App client?' }).getByRole('button', { name: 'Register client', exact: true }), 'the Mini App confirm button');
  // This stub accepts the write at once; the step-up retry of a Mini App write is the same code path as the two above.
  await expect(page.getByText('Mini App client registered', { exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const dismiss = page.getByRole('button', { name: 'Dismiss: Mini App client registered', exact: true });
  if (await dismiss.isVisible()) await dismiss.click(); // the toast may cover the form below on phone width

  await click(page, page.getByRole('tab', { name: 'Rotate a client secret', exact: true }), 'the rotate tab');
  await page.getByRole('textbox', { name: 'Client ID to rotate (required)', exact: true }).fill('store-api');
  await click(page, page.getByRole('button', { name: 'Rotate secret', exact: true }), 'the rotate button');
  await click(page, page.getByRole('dialog', { name: 'Rotate this client secret?' }).getByRole('button', { name: 'Rotate secret', exact: true }), 'the rotate confirm button');
  await verify(page, 'rotation');
  const secret = page.getByRole('dialog', { name: 'Copy the client secret now' });
  await expect(secret.getByRole('textbox', { name: /^Client secret of / })).toHaveValue(SECRET);
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the rotated secret').toEqual([]);
  await secret.getByRole('checkbox', { name: 'I have stored it in a safe place', exact: true }).check();
  await click(page, secret.getByRole('button', { name: 'Done', exact: true }), 'the done button');
  await expect(page.getByText(SECRET)).toHaveCount(0);
  expect(rotations).toEqual([null, 'proof-1']);
});
