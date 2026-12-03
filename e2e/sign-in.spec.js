// Stubbed sign-in at desktop and phone width (SYS-007). The e2e server is a dev build with no issuer configured, so
// the dev-only access-token form is the sign-in path (the redirect flow needs a live issuer: host-only).
// No page.reload() or page.goto after sign-in: the token lives in memory and a reload would sign out.
import { axeViolations, expect, meResponse, noSidewaysScroll, ok, test } from './support/backend.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const accessToken = () => `${b64({ alg: 'none' })}.${b64({ sub: 'i1', exp: Math.floor(Date.now() / 1000) + 600 })}.sig`;

test('sign in with the dev token, see the identity summary, sign out', async ({ page, backend, foreignRequests }, testInfo) => {
  const bearers = [];
  backend.on('GET /iam/me', (request) => {
    bearers.push(request.headers()['authorization']);
    return ok(meResponse({ platformPermissions: ['platform.search.read', 'platform.notifications.read'] }));
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the sign-in page').toEqual([]);
  expect(backend.calls, 'the sign-in page makes no API call').toEqual([]);

  const token = accessToken();
  await page.getByLabel('Access token').fill(token);
  await page.getByRole('button', { name: 'Sign in with token' }).click();

  await expect(page.getByText('Platform permissions: 2.')).toBeVisible();
  expect(bearers).toEqual([`Bearer ${token}`]);
  await noSidewaysScroll(page);
  await page.screenshot({ path: testInfo.outputPath('signed-in.png'), fullPage: true });
  expect(await axeViolations(page), 'axe on the signed-in placeholder').toEqual([]);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie);
  expect(stored, 'the token is not in browser storage or cookies').not.toContain(token);

  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await expect(page.getByText(/You signed out of this app/)).toBeVisible();
  expect(foreignRequests).toEqual([]);
});

test('an unreadable pasted token is refused without an API call', async ({ page, backend }) => {
  await page.goto('/');
  await page.getByLabel('Access token').fill('not-a-token');
  await page.getByRole('button', { name: 'Sign in with token' }).click();
  await expect(page.getByRole('alert')).toContainText('not a readable access token');
  expect(backend.calls).toEqual([]);
});
