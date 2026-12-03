// Session state machine (SYS-007). Plain JS: the HTTP client reads the token from here without React, and React
// subscribes through useSyncExternalStore.
//
//   anonymous | expired | logged-out --signIn--> (issuer redirect, MFA/device steps on the issuer's pages)
//       --/auth/callback--> signing-in --code exchange--> authenticated
//   authenticated --timer or 401 with the current token--> expired;  --logout--> logged-out
//
// The access token lives in a closure variable only and is never part of the snapshot, a storage or a URL.
// A page reload starts signed out; the issuer's own session makes signing in again one redirect.
import { safeReturnPath } from './return-path.js';

export const SessionStatus = Object.freeze({
  ANONYMOUS: 'anonymous',
  SIGNING_IN: 'signing-in',
  AUTHENTICATED: 'authenticated',
  EXPIRED: 'expired',
  LOGGED_OUT: 'logged-out',
});

const MAX_TIMER_MS = 2_147_483_647; // setTimeout overflows past ~24.8 days

/** Claims of a JWT payload; null when the token is not a readable JWT. */
function jwtClaims(token) {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload.padEnd(payload.length + ((4 - (payload.length % 4)) % 4), '=')));
  } catch {
    return null;
  }
}

/** Expiry of a JWT from its `exp` claim, as an ISO string; null when it cannot be read. */
export function jwtExpiry(token) {
  const exp = jwtClaims(token)?.exp;
  return Number.isFinite(exp) ? new Date(exp * 1000).toISOString() : null;
}

const initialState = Object.freeze({
  status: SessionStatus.ANONYMOUS,
  busy: false,
  /** The token subject (`sub`), which is the IAM auth identity id. Not a secret. */
  authIdentityId: null,
  expiresAt: null,
  /** Last failure, with the step it happened in, e.g. { step: 'idp', error } */
  failure: null,
});

/**
 * @param {object} deps
 * @param {ReturnType<import('../api/token-sources.js').createTokenSource>} deps.tokenSource
 * @param {() => number} [deps.now]
 * @param {{ set: typeof setTimeout, clear: typeof clearTimeout }} [deps.timers]
 * @param {number} [deps.expirySkewMs]  End the session this much before the server does.
 */
export function createSessionStore({
  tokenSource,
  now = () => Date.now(),
  timers = { set: (...a) => globalThis.setTimeout(...a), clear: (id) => globalThis.clearTimeout(id) },
  expirySkewMs = 5_000,
}) {
  let state = initialState;
  let accessToken = null;
  let returnTo = '/';
  let expiryTimer = null;
  let started = false;
  const listeners = new Set();

  function set(patch) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }

  function clearSession() {
    accessToken = null;
    if (expiryTimer !== null) timers.clear(expiryTimer);
    expiryTimer = null;
  }

  function signedOut(status, failure = null) {
    clearSession();
    set({ ...initialState, status, failure });
  }

  function establish({ token, subject, expiresAt }) {
    clearSession();
    const expiresAtMs = expiresAt ? Date.parse(expiresAt) : NaN;
    if (Number.isFinite(expiresAtMs) && expiresAtMs <= now()) {
      signedOut(SessionStatus.EXPIRED);
      return;
    }
    accessToken = token;
    if (Number.isFinite(expiresAtMs)) {
      const delay = Math.min(Math.max(0, expiresAtMs - expirySkewMs - now()), MAX_TIMER_MS);
      expiryTimer = timers.set(() => {
        expiryTimer = null;
        expire();
      }, delay);
    }
    set({
      ...initialState,
      status: SessionStatus.AUTHENTICATED,
      authIdentityId: subject ?? null,
      expiresAt: Number.isFinite(expiresAtMs) ? new Date(expiresAtMs).toISOString() : null,
    });
  }

  function expire() {
    if (state.status !== SessionStatus.AUTHENTICATED) return;
    signedOut(SessionStatus.EXPIRED);
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    /** For the HTTP client. Only a live session yields a token. */
    getAccessToken: () => (state.status === SessionStatus.AUTHENTICATED ? accessToken : null),
    /** Which sign-in UI applies: 'redirect' | 'manual' (dev only) | 'unavailable'. */
    signInKind: tokenSource.kind,
    /** The sanitized location to open after sign-in. */
    getReturnPath: () => returnTo,

    /**
     * Run once on app load (idempotent, so StrictMode's double effects are harmless).
     * Handles the issuer callback; otherwise remembers the opened path as the return path.
     * @param {{ url: URL, replaceUrl: (path: string) => void }} location
     */
    async start({ url, replaceUrl }) {
      if (started) return;
      started = true;
      if (tokenSource.isCallback(url)) {
        set({ status: SessionStatus.SIGNING_IN, busy: true });
        let result;
        try {
          result = await tokenSource.completeSignIn(url);
        } catch (error) {
          replaceUrl('/');
          signedOut(SessionStatus.ANONYMOUS, { step: 'idp', error });
          return;
        }
        returnTo = safeReturnPath(result.state?.returnTo);
        replaceUrl(returnTo);
        establish({ token: result.accessToken, subject: result.subject, expiresAt: result.expiresAt });
        return;
      }
      returnTo = safeReturnPath(`${url.pathname}${url.search}`);
    },

    /** Redirect sources: go to the issuer, coming back to `returnTo` (sanitized). */
    async signIn({ returnTo: requested } = {}) {
      if (tokenSource.kind !== 'redirect') return;
      if (requested !== undefined) returnTo = safeReturnPath(requested);
      set({ busy: true, failure: null });
      try {
        await tokenSource.beginSignIn({ returnTo });
      } catch (error) {
        set({ busy: false, failure: { step: 'idp', error } });
      }
    },

    /** DEV ONLY (manual source): use a pasted access token as the session. */
    signInWithAccessToken(token) {
      if (tokenSource.kind !== 'manual') return;
      const trimmed = String(token ?? '').trim();
      const claims = jwtClaims(trimmed);
      if (!claims) {
        set({ failure: { step: 'token', error: new Error('The pasted value is not a readable access token.') } });
        return;
      }
      establish({ token: trimmed, subject: claims.sub ?? null, expiresAt: jwtExpiry(trimmed) });
    },

    /** Client-side only: the issuer session is not ended (post-logout URI is part of SR-01). */
    async logout() {
      signedOut(SessionStatus.LOGGED_OUT);
      try {
        await tokenSource.signOut();
      } catch {
        // nothing held locally
      }
    },

    /**
     * HTTP client `onUnauthorized`. Expires the session only when the rejected request carried the CURRENT
     * session token, so a late 401 from an older session cannot sign out a new one.
     */
    handleUnauthorized(_error, { accessToken: usedToken } = {}) {
      if (state.status === SessionStatus.AUTHENTICATED && usedToken && usedToken === accessToken) expire();
    },
  };
}
