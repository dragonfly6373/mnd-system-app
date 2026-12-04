// Full sign-out (user decision 2026-12-04 (D6)) against a STUBBED issuer: the app is served by the second dev server
// (playwright.config.js, OIDC enabled) and every request to https://iam.e2e.test is answered in the browser, so the spec
// never leaves the stubbed origins. It asserts the refresh-token revocation, then the end-session request with
// `id_token_hint` and `post_logout_redirect_uri`, then the safe landing on the sign-in page.
// No page.reload() or page.goto after sign-in: the tokens live in memory.
import { dashboardSummaryResponse, expect, meResponse, noSidewaysScroll, ok, signOut, test } from './support/backend.js';

const ISSUER = 'https://iam.e2e.test';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const json = (body) => ({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });

/** Answers the issuer endpoints in the browser; `log` records the ones the spec asserts, in arrival order. */
async function stubIssuer(page, log) {
  let nonce = null;
  await page.route(`${ISSUER}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    switch (url.pathname) {
      case '/.well-known/openid-configuration':
        return route.fulfill(json({
          issuer: ISSUER,
          authorization_endpoint: `${ISSUER}/connect/authorize`,
          token_endpoint: `${ISSUER}/connect/token`,
          revocation_endpoint: `${ISSUER}/connect/revoke`,
          end_session_endpoint: `${ISSUER}/connect/logout`,
          jwks_uri: `${ISSUER}/.well-known/jwks.json`,
        }));
      case '/connect/authorize': {
        nonce = url.searchParams.get('nonce');
        const back = new URL(url.searchParams.get('redirect_uri'));
        back.searchParams.set('code', 'code-1');
        back.searchParams.set('state', url.searchParams.get('state'));
        return route.fulfill({ status: 302, headers: { location: back.href } });
      }
      case '/connect/token': {
        const now = Math.floor(Date.now() / 1000);
        log.idToken = `${b64url({ alg: 'none' })}.${b64url({ iss: ISSUER, sub: 'i1', aud: 'system-web', iat: now, exp: now + 600, ...(nonce ? { nonce } : {}) })}.sig`;
        const access = `${b64url({ alg: 'none' })}.${b64url({ sub: 'i1', exp: now + 600 })}.sig`;
        return route.fulfill(json({ access_token: access, token_type: 'Bearer', expires_in: 600, id_token: log.idToken, refresh_token: 'refresh-1', scope: 'openid email profile' }));
      }
      case '/connect/revoke':
        log.events.push({ what: 'revoke', body: request.postData() });
        return route.fulfill({ status: 200, headers: CORS, body: '' });
      case '/connect/logout': {
        log.events.push({ what: 'end-session', params: Object.fromEntries(url.searchParams) });
        return route.fulfill({ status: 302, headers: { location: url.searchParams.get('post_logout_redirect_uri') } });
      }
      default:
        return route.fulfill({ status: 404, headers: CORS, body: `e2e issuer stub: no answer for ${url.pathname}` });
    }
  });
}

test('sign out revokes the refresh token, ends the issuer session with the hint, and lands on sign-in', async ({ page, baseURL, backend }) => {
  const log = { events: [], idToken: null };
  await stubIssuer(page, log);
  backend.on('GET /iam/me', ok(meResponse({ platformPermissions: ['platform.search.read'] })));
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
