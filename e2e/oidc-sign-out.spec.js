// Full sign-out (user decision 2026-12-04 (D6)) against a STUBBED issuer: the app is served by the second dev server
// (playwright.config.js, OIDC enabled) and every request to https://iam.e2e.test is answered in the browser, so the spec
// never leaves the stubbed origins. It asserts the refresh-token revocation, then the end-session request with
// `id_token_hint` and `post_logout_redirect_uri`, then the safe landing on the sign-in page.
// No page.reload() or page.goto after sign-in: the tokens live in memory.
import { dashboardSummaryResponse, expect, meResponse, noSidewaysScroll, ok, signOut, test } from './support/backend.js';
import { stubIssuer } from './support/issuer-stub.js';

test('sign out revokes the refresh token, ends the issuer session with the hint, and lands on sign-in', async ({ page, baseURL, backend }) => {
  const log = { events: [], idToken: null };
  await stubIssuer(page, log);
  backend.on('GET /system/iam/me', ok(meResponse({ platformPermissions: ['platform.search.read'] })));
  backend.on('GET /system/dashboard/summary', ok(dashboardSummaryResponse({ workflows: undefined })));

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue to sign in', exact: true }).click();
  await expect(page.getByText('Platform permissions: 1.')).toBeVisible();
  expect(log.idToken, 'the stub issuer issued an ID token').toBeTruthy();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie);
  expect(stored, 'the ID token is not in browser storage or cookies').not.toContain(log.idToken);

  await signOut(page);

  // logout() ends the local session first, so the sign-in page shows BEFORE the revocation and the end-session redirect
  // run; wait for the redirect request itself instead of asserting the event log as soon as the heading appears.
  await expect.poll(() => log.events.map((event) => event.what), { message: 'the end-session redirect is sent' }).toContain('end-session');
  // The stub end-session answers with a redirect to post_logout_redirect_uri, so the app root loads and leads to sign-in.
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  expect(page.url()).toContain('/login');
  expect(log.events.map((event) => event.what), 'revocation comes before the end-session redirect').toEqual(['revoke', 'end-session']);
  expect(new URLSearchParams(log.events[0].body).get('token_type_hint')).toBe('refresh_token');
  const endSession = log.events[1].params;
  expect(endSession.id_token_hint).toBe(log.idToken);
  expect(endSession.post_logout_redirect_uri).toBe(`${baseURL}/`);
  await noSidewaysScroll(page);
});
