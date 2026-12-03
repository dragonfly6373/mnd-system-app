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

  it('a 401 for the current token expires the session; a late 401 of an older token does not', async () => {
    const { store, replaceUrl } = setup();
    await store.start({ url: at('/auth/callback?code=c'), replaceUrl });
    store.handleUnauthorized(null, { accessToken: 'OLD' });
    expect(store.getSnapshot().status).toBe('authenticated');
    store.handleUnauthorized(null, { accessToken: 'AT-1' });
    expect(store.getSnapshot().status).toBe('expired');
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
