// Session state machine (SYS-007). Plain JS: the HTTP client reads the token from here without React, and React
// subscribes through useSyncExternalStore.
//
//   anonymous | expired | logged-out --signIn--> (issuer redirect, MFA/device steps on the issuer's pages)
//       --/auth/callback--> signing-in --code exchange--> authenticated
//   authenticated --timer or 401 with the current token--> expired;  --logout--> logged-out
//   authenticated --renewal timer (renewable sessions)--> authenticated with a new token, or expired + failure 'renew'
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
const RENEW_LEAD_MS = 60_000; // renew this long before expiry (at most half of the token lifetime)
const RENEW_RETRY_MS = 10_000; // one more try after a failed renewal while the token still lives
const MAX_RENEW_ATTEMPTS = 3;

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
  let renewTimer = null;
  let canRenew = false; // the current session has a refresh token and a source that can renew
  let renewing = null; // the single in-flight renewal
  let generation = 0; // bumped when a session ends, so a late renewal result cannot revive it
  let started = false;
  const listeners = new Set();

  function set(patch) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }

  function clearSession() {
    accessToken = null;
    canRenew = false;
    generation += 1;
    renewing = null;
    if (expiryTimer !== null) timers.clear(expiryTimer);
    expiryTimer = null;
    if (renewTimer !== null) timers.clear(renewTimer);
    renewTimer = null;
  }

  function signedOut(status, failure = null) {
    clearSession();
    set({ ...initialState, status, failure });
  }

  function scheduleRenewal(expiresAtMs, delayOverride) {
    if (renewTimer !== null) timers.clear(renewTimer);
    renewTimer = null;
    if (!Number.isFinite(expiresAtMs) || typeof tokenSource.renew !== 'function') return;
    const lifetime = expiresAtMs - now();
    const lead = Math.min(RENEW_LEAD_MS, lifetime / 2);
    const delay = delayOverride ?? Math.min(Math.max(0, lifetime - lead), MAX_TIMER_MS);
    renewTimer = timers.set(() => {
      renewTimer = null;
      void renew();
    }, delay);
  }

  /** Silent renewal; one call at a time (callers share the in-flight promise). A failure ends the session with the 'renew' step. */
  function renew(attempt = 1) {
    if (renewing) return renewing;
    if (state.status !== SessionStatus.AUTHENTICATED || typeof tokenSource.renew !== 'function') return Promise.resolve(false);
    const mine = generation;
    const run = (async () => {
      try {
        const result = await tokenSource.renew();
        if (mine !== generation) return false; // signed out or expired while waiting
        if (state.authIdentityId && result.subject && result.subject !== state.authIdentityId) throw new Error('The renewed session belongs to another identity.');
        const expiresAtMs = result.expiresAt ? Date.parse(result.expiresAt) : NaN;
        if (!Number.isFinite(expiresAtMs) || expiresAtMs <= now()) throw new Error('The renewed access token has no usable expiry.');
        establish({ token: result.accessToken, subject: state.authIdentityId, expiresAt: result.expiresAt, renewable: result.renewable !== false });
        return true;
      } catch (error) {
        if (mine !== generation) return false;
        const expiresAtMs = state.expiresAt ? Date.parse(state.expiresAt) : NaN;
        if (attempt < MAX_RENEW_ATTEMPTS && Number.isFinite(expiresAtMs) && expiresAtMs - expirySkewMs - now() > RENEW_RETRY_MS) {
          renewing = null;
          renewTimer = timers.set(() => {
            renewTimer = null;
            void renew(attempt + 1);
          }, RENEW_RETRY_MS);
          return false;
        }
        if (state.status === SessionStatus.AUTHENTICATED) {
          signedOut(SessionStatus.EXPIRED, { step: 'renew', error });
          void Promise.resolve(tokenSource.signOut()).catch(() => {}); // drop the refresh token
        }
        return false;
      }
    })();
    renewing = run;
    return run;
  }

  function establish({ token, subject, expiresAt, renewable = false }) {
    clearSession();
    const expiresAtMs = expiresAt ? Date.parse(expiresAt) : NaN;
    if (Number.isFinite(expiresAtMs) && expiresAtMs <= now()) {
      signedOut(SessionStatus.EXPIRED);
      return;
    }
    accessToken = token;
    canRenew = renewable && typeof tokenSource.renew === 'function';
    if (Number.isFinite(expiresAtMs)) {
      const delay = Math.min(Math.max(0, expiresAtMs - expirySkewMs - now()), MAX_TIMER_MS);
      expiryTimer = timers.set(() => {
        expiryTimer = null;
        expire();
      }, delay);
    }
    if (renewable) scheduleRenewal(expiresAtMs);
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
        establish({ token: result.accessToken, subject: result.subject, expiresAt: result.expiresAt, renewable: result.renewable === true });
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

    /**
     * Full sign-out (D6): the session ends locally first (access token gone, the app's query cache is cleared by the
     * services wiring), then the token source revokes the refresh token and redirects to the issuer's end-session.
     * A failure of either step is swallowed: the person is signed out here either way.
     */
    async logout() {
      signedOut(SessionStatus.LOGGED_OUT);
      try {
        await (tokenSource.endSession ? tokenSource.endSession() : tokenSource.signOut());
      } catch {
        // the local session is already gone; the issuer session may remain (the sign-in page explains this)
      }
    },

    /**
     * HTTP client `onUnauthorized`. Resolves to `true` when the request should be sent once more with the current token.
     *  - Not signed in, or no token on the request: nothing to do.
     *  - The 401 carried an OLDER token (a renewal happened since): the current token is probably fine, so retry with it.
     *  - The 401 carried the CURRENT token: try ONE renewal (the single in-flight `renew()` is shared) and retry with the
     *    new token. The session ends only when the session cannot renew, the renewal fails, or the retry is also a 401
     *    (`retried`). A request that must not be repeated (`retryable: false`, e.g. a single-use step-up proof) still
     *    renews the session but is not retried.
     * @returns {Promise<boolean>}
     */
    async handleUnauthorized(_error, { accessToken: usedToken, retryable = true, retried = false } = {}) {
      if (state.status !== SessionStatus.AUTHENTICATED || !usedToken) return false;
      if (usedToken !== accessToken) return retryable; // an older session or token: never ends the current one
      if (retried || !canRenew) {
        expire();
        return false;
      }
      const renewed = await renew();
      if (state.status !== SessionStatus.AUTHENTICATED) return false; // the session ended meanwhile (renew() itself, or a sign-out)
      if (!renewed) {
        // renew() may have scheduled another attempt; this 401 is the proof the token is dead, so end the session.
        signedOut(SessionStatus.EXPIRED, { step: 'renew', error: _error });
        void Promise.resolve(tokenSource.signOut()).catch(() => {}); // drop the refresh token
        return false;
      }
      return retryable;
    },
  };
}
