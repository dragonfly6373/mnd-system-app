// A stubbed OIDC issuer answered inside the browser (https://iam.e2e.test never resolves). Shared by the oidc-*.spec.js
// specs, which run against the second dev server (playwright.config.js). Each request to the issuer is recorded in
// `log.events` in arrival order when it is one a spec asserts (revoke, end-session).
export const ISSUER = 'https://iam.e2e.test';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const json = (body) => ({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });

/** Answers the issuer endpoints in the browser; `log` records the ones the spec asserts, in arrival order. */
export async function stubIssuer(page, log) {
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
