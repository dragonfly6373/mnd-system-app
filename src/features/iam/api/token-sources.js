// Where the person's access token comes from (SYS-007).
//
// Unlike the admin app (which exchanges an ID token at store-api `/auth/login`), this app uses the access token
// that the IAM issuer returns from the authorization code + PKCE flow as the bearer for `/api` (ADR-001 D3/D4;
// person tokens carry the `store-api` audience, IAM ADR-008). The MFA and new-device steps run on the issuer's own
// pages inside the authorization flow (IAM ADR-004), so the SPA never handles a challenge token.
//
// Every source has the same shape:
//   kind:            'redirect' (the IAM issuer), 'manual' (dev-only paste form) or 'unavailable' (not configured)
//   isCallback(url): true when `url` is the issuer redirect back to this app
//   beginSignIn(state)   redirect sources: navigate to the issuer; `state` comes back on the callback
//   completeSignIn(url)  redirect sources: exchange the code -> { accessToken, expiresAt, subject, state }
//   signOut()            forget anything the source holds locally
import { InMemoryWebStorage, UserManager, WebStorageStateStore } from 'oidc-client-ts';

/**
 * - The signed-in user (access/ID tokens) is kept in memory only, never in browser storage.
 * - The PKCE verifier and our `state` sit in sessionStorage only for the round trip to the issuer;
 *   oidc-client-ts removes them when the callback is processed.
 * - No silent renew, no session monitoring, no refresh token: the session ends when the access token expires and
 *   the person signs in again (the issuer's own session makes that one redirect).
 */
export function createOidcUserManager(config) {
  return new UserManager({
    authority: config.issuer,
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: config.scope,
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    stateStore: new WebStorageStateStore({ store: globalThis.sessionStorage }),
    automaticSilentRenew: false,
    monitorSession: false,
    loadUserInfo: false,
  });
}

export function createOidcTokenSource(config, { userManager } = {}) {
  const manager = userManager ?? createOidcUserManager(config);
  const callbackPath = new URL(config.redirectUri).pathname;

  return {
    kind: 'redirect',
    isCallback: (url) => url.pathname === callbackPath,
    beginSignIn: (state) => manager.signinRedirect({ state }),
    async completeSignIn(url) {
      const user = await manager.signinCallback(url.href);
      if (!user?.access_token) throw new Error('The identity provider did not return an access token.');
      const result = {
        accessToken: user.access_token,
        expiresAt: Number.isFinite(user.expires_at) ? new Date(user.expires_at * 1000).toISOString() : null,
        subject: user.profile?.sub ?? null,
        state: user.state ?? {},
      };
      await manager.removeUser(); // the session store holds the token; keep nothing else around
      return result;
    },
    signOut: () => manager.removeUser(),
  };
}

/** Production build without OIDC configuration: sign-in is impossible and the UI says so. */
export function createUnavailableTokenSource() {
  return { kind: 'unavailable', isCallback: () => false, signOut: async () => {} };
}

/**
 * DEV ONLY: a dev build with no issuer configured accepts a pasted access token (the backend still verifies it).
 * `config.devMode` is `import.meta.env.DEV`, so production builds drop this branch and the form behind it
 * (checked by scripts/check-dist-dev-adapter.mjs after `npm run build`).
 */
export function createDevTokenSource() {
  return { kind: 'manual', isCallback: () => false, signOut: async () => {} };
}

/** @param {ReturnType<import('@common/config/env.js').readOidcConfig>} config */
export function createTokenSource(config) {
  if (config.enabled) return createOidcTokenSource(config);
  if (config.devMode) return createDevTokenSource();
  return createUnavailableTokenSource();
}
