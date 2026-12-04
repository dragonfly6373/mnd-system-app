import { describe, expect, it, vi } from 'vitest';
import { createSessionStore, jwtExpiry, SessionStatus } from './session-store.js';

const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const jwt = (claims) => `${b64({ alg: 'none' })}.${b64(claims)}.sig`;

const NOW = Date.parse('2026-12-03T10:00:00Z');
const later = (ms) => new Date(NOW + ms).toISOString();

function fakeTimers() {
  const pending = [];
  return {
    set: (fn, delay) => (pending.push({ fn, delay }), pending.length - 1),
    clear: (id) => { pending[id] = null; },
    pending,
    fire: () => pending.filter(Boolean).forEach((t) => t.fn()),
  };
}

function setup({ kind = 'redirect', source = {}, timers = fakeTimers() } = {}) {
  const tokenSource = {
    kind,
    isCallback: (url) => url.pathname === '/auth/callback',
    beginSignIn: vi.fn(async () => {}),
    completeSignIn: vi.fn(async () => ({ accessToken: 'AT-1', expiresAt: later(900_000), subject: 'id-1', state: { returnTo: '/workflows' } })),
    signOut: vi.fn(async () => {}),
    ...source,
  };
  const store = createSessionStore({ tokenSource, now: () => NOW, timers });
  const replaceUrl = vi.fn();
  return { store, tokenSource, timers, replaceUrl };
}
const at = (path) => new URL(path, 'https://system.test');

describe('session store', () => {
  it('starts anonymous with no token', () => {
    const { store } = setup();
    expect(store.getSnapshot().status).toBe(SessionStatus.ANONYMOUS);
    expect(store.getAccessToken()).toBeNull();
  });

  it('completes the issuer callback: token in memory, identity from the subject, return path restored', async () => {
    const { store, replaceUrl } = setup();
    await store.start({ url: at('/auth/callback?code=c&state=s'), replaceUrl });
    expect(store.getSnapshot()).toMatchObject({ status: 'authenticated', authIdentityId: 'id-1', failure: null });
    expect(store.getAccessToken()).toBe('AT-1');
    expect(store.getReturnPath()).toBe('/workflows');
    expect(replaceUrl).toHaveBeenCalledWith('/workflows');
    expect(JSON.stringify(store.getSnapshot())).not.toContain('AT-1'); // never part of the snapshot
  });

  it('a callback failure returns to anonymous with the idp step', async () => {
    const { store, replaceUrl } = setup({ source: { completeSignIn: vi.fn(async () => { throw new Error('bad state'); }) } });
    await store.start({ url: at('/auth/callback?error=access_denied'), replaceUrl });
    expect(store.getSnapshot().status).toBe('anonymous');
    expect(store.getSnapshot().failure.step).toBe('idp');
    expect(replaceUrl).toHaveBeenCalledWith('/');
    expect(store.getAccessToken()).toBeNull();
  });

  it('start is idempotent (StrictMode runs effects twice)', async () => {
    const { store, tokenSource, replaceUrl } = setup();
    await Promise.all([store.start({ url: at('/auth/callback?code=c'), replaceUrl }), store.start({ url: at('/auth/callback?code=c'), replaceUrl })]);
    expect(tokenSource.completeSignIn).toHaveBeenCalledTimes(1);
  });

  it('outside the callback it remembers the opened path, sanitized', async () => {
    const { store, replaceUrl } = setup();
    await store.start({ url: at('/security/clients?x=1'), replaceUrl });
    expect(store.getReturnPath()).toBe('/security/clients?x=1');
    expect(replaceUrl).not.toHaveBeenCalled();
  });

  it('signIn sends the sanitized return path to the issuer; an open redirect falls back to /', async () => {
    const { store, tokenSource } = setup();
    await store.signIn({ returnTo: 'https://evil.test/x' });
    expect(tokenSource.beginSignIn).toHaveBeenCalledWith({ returnTo: '/' });
  });

  it('a failed redirect shows the failure and allows another try', async () => {
    const { store } = setup({ source: { beginSignIn: vi.fn(async () => { throw new Error('discovery failed'); }) } });
    await store.signIn();
    expect(store.getSnapshot()).toMatchObject({ busy: false, failure: { step: 'idp' } });
  });

  it('expires itself shortly before the token does and drops the token', async () => {
    const { store, timers, replaceUrl } = setup();
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    expect(timers.pending[0].delay).toBe(900_000 - 5_000);
    timers.fire();
    expect(store.getSnapshot().status).toBe('expired');
    expect(store.getAccessToken()).toBeNull();
  });

  it('refuses a token that is already expired', async () => {
    const { store, replaceUrl } = setup({ source: { completeSignIn: vi.fn(async () => ({ accessToken: 'AT', expiresAt: later(-1000), subject: 's', state: {} })) } });
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    expect(store.getSnapshot().status).toBe('expired');
    expect(store.getAccessToken()).toBeNull();
  });

  it('a 401 for the current token of a session that cannot renew expires it; a late 401 of an older token does not', async () => {
    const { store, replaceUrl } = setup();
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    await expect(store.handleUnauthorized(null, { accessToken: 'OLD' })).resolves.toBe(true); // retry with the current token
    expect(store.getSnapshot().status).toBe('authenticated');
    await expect(store.handleUnauthorized(null, { accessToken: 'AT-1' })).resolves.toBe(false);
    expect(store.getSnapshot().status).toBe('expired');
  });

  it('a 401 without a token on the request, or after the session ended, changes nothing', async () => {
    const { store, replaceUrl } = setup();
    await expect(store.handleUnauthorized(null, { accessToken: 'AT-1' })).resolves.toBe(false); // anonymous
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    await expect(store.handleUnauthorized(null, { accessToken: null })).resolves.toBe(false);
    expect(store.getSnapshot().status).toBe('authenticated');
  });

  it('logout ends the session locally, then asks the source to end the issuer session (D6)', async () => {
    const endSession = vi.fn(async () => {});
    const { store, tokenSource, replaceUrl } = setup({ source: { endSession } });
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    const statusAtRedirect = [];
    endSession.mockImplementation(async () => { statusAtRedirect.push(store.getSnapshot().status, store.getAccessToken()); });
    await store.logout();
    expect(statusAtRedirect).toEqual(['logged-out', null]);
    expect(endSession).toHaveBeenCalledTimes(1);
    expect(tokenSource.signOut).not.toHaveBeenCalled();
  });

  it('logout still ends the session when the end-session step fails', async () => {
    const { store, replaceUrl } = setup({ source: { endSession: vi.fn(async () => { throw new Error('no end_session_endpoint'); }) } });
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    await expect(store.logout()).resolves.toBeUndefined();
    expect(store.getSnapshot().status).toBe('logged-out');
    expect(store.getAccessToken()).toBeNull();
  });

  it('logout is client-side, forgets the token and clears the source', async () => {
    const { store, tokenSource, replaceUrl } = setup();
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    await store.logout();
    expect(store.getSnapshot().status).toBe('logged-out');
    expect(store.getAccessToken()).toBeNull();
    expect(tokenSource.signOut).toHaveBeenCalled();
  });

  it('notifies subscribers and stops after unsubscribe', async () => {
    const { store, replaceUrl } = setup();
    const listener = vi.fn();
    const off = store.subscribe(listener);
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    expect(listener).toHaveBeenCalled();
    off();
    listener.mockClear();
    await store.logout();
    expect(listener).not.toHaveBeenCalled();
  });

  it('never writes the token to Storage', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    const { store, replaceUrl } = setup();
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    expect(spy).not.toHaveBeenCalled();
    expect(JSON.stringify({ ...localStorage })).not.toContain('AT-1');
    expect(document.cookie).not.toContain('AT-1');
    spy.mockRestore();
  });

  describe('silent renewal (user decision 2026-12-04 (D1))', () => {
    const renewable = (renew, extra = {}) => ({
      completeSignIn: vi.fn(async () => ({ accessToken: 'AT-1', expiresAt: later(600_000), subject: 'id-1', state: {}, renewable: true })),
      renew,
      ...extra,
    });
    const live = (timers) => timers.pending.filter(Boolean);
    const open = async (ctx) => ctx.store.start({ url: at('/auth/callback?code=c'), replaceUrl: ctx.replaceUrl });

    it('renews before expiry and swaps the token without leaving the session', async () => {
      const renew = vi.fn(async () => ({ accessToken: 'AT-2', expiresAt: later(1_200_000), subject: 'id-1', renewable: true }));
      const ctx = setup({ source: renewable(renew) });
      await open(ctx);
      expect(ctx.timers.pending[1].delay).toBe(600_000 - 60_000);
      await ctx.timers.pending[1].fn();
      expect(renew).toHaveBeenCalledTimes(1);
      expect(ctx.store.getAccessToken()).toBe('AT-2');
      expect(ctx.store.getSnapshot()).toMatchObject({ status: 'authenticated', authIdentityId: 'id-1', failure: null });
      expect(ctx.store.getSnapshot().expiresAt).toBe(later(1_200_000));
      expect(ctx.timers.pending[0]).toBeNull(); // the old expiry timer was replaced
      expect(ctx.timers.pending.slice(-2).map((t) => t.delay)).toEqual([1_200_000 - 5_000, 1_200_000 - 60_000]);
      expect(JSON.stringify(ctx.store.getSnapshot())).not.toContain('AT-2');
    });

    describe('a 401 for the current token (renewal race, run 8)', () => {
      const AT2 = { accessToken: 'AT-2', expiresAt: later(1_200_000), subject: 'id-1', renewable: true };
      const signedIn = async (renew) => {
        const ctx = setup({ source: renewable(renew) });
        await ctx.store.start({ url: at('/auth/callback?code=c'), replaceUrl: ctx.replaceUrl });
        return ctx;
      };

      it('renews once, keeps the session and asks for a retry', async () => {
        const renew = vi.fn(async () => AT2);
        const { store } = await signedIn(renew);
        await expect(store.handleUnauthorized(null, { accessToken: 'AT-1' })).resolves.toBe(true);
        expect(renew).toHaveBeenCalledTimes(1);
        expect(store.getSnapshot().status).toBe('authenticated');
        expect(store.getAccessToken()).toBe('AT-2');
      });

      it('shares the in-flight renewal instead of starting another', async () => {
        let resolve;
        const renew = vi.fn(() => new Promise((r) => { resolve = r; }));
        const { store } = await signedIn(renew);
        const first = store.handleUnauthorized(null, { accessToken: 'AT-1' });
        const second = store.handleUnauthorized(null, { accessToken: 'AT-1' });
        resolve(AT2);
        await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
        expect(renew).toHaveBeenCalledTimes(1);
      });

      it('ends the session with the renew step, and drops the refresh token, when the renewal fails', async () => {
        const renew = vi.fn(async () => { throw new Error('invalid_grant'); });
        const { store, tokenSource } = await signedIn(renew);
        await expect(store.handleUnauthorized(null, { accessToken: 'AT-1' })).resolves.toBe(false);
        expect(store.getSnapshot()).toMatchObject({ status: 'expired', failure: { step: 'renew' } });
        expect(store.getAccessToken()).toBeNull();
        expect(tokenSource.signOut).toHaveBeenCalled();
      });

      it('a 401 on the retry (retried) ends the session without another renewal', async () => {
        const renew = vi.fn(async () => AT2);
        const { store } = await signedIn(renew);
        await store.handleUnauthorized(null, { accessToken: 'AT-1' });
        await expect(store.handleUnauthorized(null, { accessToken: 'AT-2', retried: true })).resolves.toBe(false);
        expect(renew).toHaveBeenCalledTimes(1);
        expect(store.getSnapshot().status).toBe('expired');
      });

      it('a late 401 of an older token retries with the current one and does not renew or end the session', async () => {
        const renew = vi.fn(async () => AT2);
        const { store } = await signedIn(renew);
        await store.handleUnauthorized(null, { accessToken: 'AT-1' }); // now AT-2 is current
        renew.mockClear();
        await expect(store.handleUnauthorized(null, { accessToken: 'AT-1' })).resolves.toBe(true);
        expect(renew).not.toHaveBeenCalled();
        expect(store.getSnapshot().status).toBe('authenticated');
      });

      it('a request that must not be repeated (step-up proof) still renews the session but is not retried', async () => {
        const renew = vi.fn(async () => AT2);
        const { store } = await signedIn(renew);
        await expect(store.handleUnauthorized(null, { accessToken: 'AT-1', retryable: false })).resolves.toBe(false);
        expect(store.getAccessToken()).toBe('AT-2');
        await expect(store.handleUnauthorized(null, { accessToken: 'OLD', retryable: false })).resolves.toBe(false);
      });
    });

    it('runs one renewal at a time', async () => {
      let resolve;
      const renew = vi.fn(() => new Promise((r) => { resolve = r; }));
      const ctx = setup({ source: renewable(renew) });
      await open(ctx);
      const first = ctx.timers.pending[1].fn();
      ctx.timers.pending[1].fn(); // a second trigger while the first is in flight
      expect(renew).toHaveBeenCalledTimes(1);
      resolve({ accessToken: 'AT-2', expiresAt: later(1_200_000), subject: 'id-1', renewable: true });
      await first;
      expect(ctx.store.getAccessToken()).toBe('AT-2');
    });

    it('retries a failed renewal while the token lives, then ends the session with the renew step and drops the refresh token', async () => {
      const renew = vi.fn(async () => { throw new Error('invalid_grant'); });
      const ctx = setup({ source: renewable(renew) });
      await open(ctx);
      await ctx.timers.pending[1].fn(); // attempt 1 fails: a retry is scheduled, the session stays
      expect(ctx.store.getSnapshot().status).toBe('authenticated');
      const retry = live(ctx.timers).at(-1);
      expect(retry.delay).toBe(10_000);
      await retry.fn(); // attempt 2
      await live(ctx.timers).at(-1).fn(); // attempt 3: out of tries
      expect(renew).toHaveBeenCalledTimes(3);
      expect(ctx.store.getSnapshot()).toMatchObject({ status: 'expired', failure: { step: 'renew' } });
      expect(ctx.store.getAccessToken()).toBeNull();
      expect(ctx.tokenSource.signOut).toHaveBeenCalled();
    });

    it('ends the session at once when the token is about to expire and renewal fails', async () => {
      const ctx = setup({ source: renewable(vi.fn(async () => { throw new Error('invalid_grant'); }), { completeSignIn: vi.fn(async () => ({ accessToken: 'AT-1', expiresAt: later(12_000), subject: 'id-1', state: {}, renewable: true })) }) });
      await open(ctx);
      await ctx.timers.pending[1].fn();
      expect(ctx.store.getSnapshot()).toMatchObject({ status: 'expired', failure: { step: 'renew' } });
    });

    it('refuses a renewed token of another identity', async () => {
      const ctx = setup({ source: renewable(vi.fn(async () => ({ accessToken: 'AT-X', expiresAt: later(1_200_000), subject: 'someone-else', renewable: true }))) });
      await open(ctx);
      await ctx.timers.pending[1].fn();
      await live(ctx.timers).at(-1).fn();
      await live(ctx.timers).at(-1).fn();
      expect(ctx.store.getAccessToken()).toBeNull();
      expect(ctx.store.getSnapshot().status).toBe('expired');
    });

    it('a result that arrives after sign-out does not revive the session', async () => {
      let resolve;
      const ctx = setup({ source: renewable(vi.fn(() => new Promise((r) => { resolve = r; }))) });
      await open(ctx);
      const pending = ctx.timers.pending[1].fn();
      await ctx.store.logout();
      resolve({ accessToken: 'AT-2', expiresAt: later(1_200_000), subject: 'id-1', renewable: true });
      await pending;
      expect(ctx.store.getSnapshot().status).toBe('logged-out');
      expect(ctx.store.getAccessToken()).toBeNull();
    });

    it('logout cancels the renewal timer and signs the source out', async () => {
      const ctx = setup({ source: renewable(vi.fn()) });
      await open(ctx);
      await ctx.store.logout();
      expect(live(ctx.timers)).toEqual([]);
      expect(ctx.tokenSource.signOut).toHaveBeenCalled();
    });

    it('a session without a refresh token schedules no renewal', async () => {
      const ctx = setup({ source: { renew: vi.fn() } });
      await open(ctx);
      expect(live(ctx.timers)).toHaveLength(1);
    });
  });

  describe('dev (manual) source', () => {
    it('uses a pasted token as the session with the subject and expiry from its claims', () => {
      const { store } = setup({ kind: 'manual' });
      const exp = Math.floor((NOW + 600_000) / 1000);
      store.signInWithAccessToken(` ${jwt({ sub: 'dev-1', exp })} `);
      expect(store.getSnapshot()).toMatchObject({ status: 'authenticated', authIdentityId: 'dev-1', expiresAt: new Date(exp * 1000).toISOString() });
    });

    it('rejects an unreadable value', () => {
      const { store } = setup({ kind: 'manual' });
      store.signInWithAccessToken('not-a-jwt');
      expect(store.getSnapshot().status).toBe('anonymous');
      expect(store.getSnapshot().failure.step).toBe('token');
    });

    it('is ignored for a redirect source', () => {
      const { store } = setup({ kind: 'redirect' });
      store.signInWithAccessToken(jwt({ sub: 'x', exp: 9_999_999_999 }));
      expect(store.getSnapshot().status).toBe('anonymous');
    });
  });
});

describe('jwtExpiry', () => {
  it('reads exp as an ISO string and returns null for junk', () => {
    expect(jwtExpiry(jwt({ exp: 1_800_000_000 }))).toBe('2027-01-15T08:00:00.000Z');
    expect(jwtExpiry('a.b.c')).toBeNull();
    expect(jwtExpiry(jwt({}))).toBeNull();
  });
});
