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
//   renew()              optional: silent renewal with the in-memory rotating refresh token -> { accessToken, expiresAt, subject }
//   signOut()            forget anything the source holds locally (the refresh token included); no redirect
//   endSession()         optional, a user-chosen sign-out: signOut() and then the issuer's end-session redirect (D6)
import { InMemoryWebStorage, UserManager, WebStorageStateStore } from 'oidc-client-ts';

/**
 * - The signed-in user (access/ID tokens) is kept in memory only, never in browser storage.
 * - The PKCE verifier and our `state` sit in sessionStorage only for the round trip to the issuer;
 *   oidc-client-ts removes them when the callback is processed.
 * - Silent renewal (user decision 2026-12-04 (D1)): the issuer's rotating refresh token stays in that same in-memory
 *   store (never Storage, a cookie or a URL) and is used by `renew()`; there is no iframe renew and no session
 *   monitoring. Without a refresh token the session ends at access-token expiry and the person signs in again.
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
    automaticSilentRenew: false, // the session store schedules renewal itself (single in-flight, failure -> sign-in)
    monitorSession: false,
    loadUserInfo: false,
  });
}

function describe(user) {
  return {
    accessToken: user.access_token,
    expiresAt: Number.isFinite(user.expires_at) ? new Date(user.expires_at * 1000).toISOString() : null,
    subject: user.profile?.sub ?? null,
  };
}

export function createOidcTokenSource(config, { userManager } = {}) {
  const manager = userManager ?? createOidcUserManager(config);
  const callbackPath = new URL(config.redirectUri).pathname;
  // The ID token is kept only here, in memory, for the end-session `id_token_hint` (never in a storage, cookie or URL).
  let idToken = null;

  /** Revoke the refresh token (best effort), then drop the user from memory. Never throws. */
  async function forgetSession() {
    try {
      await manager.revokeTokens(['refresh_token']); // best effort: end the refresh token at the issuer
    } catch {
      // revocation is not available or the issuer is unreachable; the token is dropped locally below
    }
    try {
      await manager.removeUser();
    } catch {
      // nothing held
    }
  }

  return {
    kind: 'redirect',
    isCallback: (url) => url.pathname === callbackPath,
    beginSignIn: (state) => manager.signinRedirect({ state }),
    async completeSignIn(url) {
      const user = await manager.signinCallback(url.href);
      if (!user?.access_token) throw new Error('The identity provider did not return an access token.');
      idToken = user.id_token ?? null;
      const result = { ...describe(user), state: user.state ?? {}, renewable: Boolean(user.refresh_token) };
      // The session store holds the access token. Keep the manager's (in-memory) user only for its refresh token.
      if (!result.renewable) await manager.removeUser();
      return result;
    },
    async renew() {
      const user = await manager.signinSilent(); // refresh_token grant; the rotated token replaces the old one in memory
      if (!user?.access_token) throw new Error('The identity provider did not return an access token.');
      idToken = user.id_token ?? idToken;
      return { ...describe(user), renewable: Boolean(user.refresh_token) };
    },
    async signOut() {
      idToken = null;
      await forgetSession();
    },
    /**
     * Full sign-out (D6): revoke, drop the tokens from memory, then send the browser to the issuer's end-session endpoint
     * with `id_token_hint` and `post_logout_redirect_uri`. A failed revocation does not stop the redirect.
     * Rejects only if the redirect itself cannot start (e.g. no end-session endpoint); the caller is already signed out locally.
     */
    async endSession() {
      const hint = idToken;
      idToken = null;
      await forgetSession();
      await manager.signoutRedirect({
        ...(hint ? { id_token_hint: hint } : {}),
        post_logout_redirect_uri: config.postLogoutRedirectUri,
      });
    },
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
