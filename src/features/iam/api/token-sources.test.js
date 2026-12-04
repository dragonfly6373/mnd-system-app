import { describe, expect, it, vi } from 'vitest';
import { createDevTokenSource, createOidcTokenSource, createTokenSource, createUnavailableTokenSource } from './token-sources.js';

const config = { enabled: true, issuer: 'https://iam.test', clientId: 'system-web', scope: 'openid email profile', redirectUri: 'https://system.test/auth/callback', postLogoutRedirectUri: 'https://system.test/', devMode: false };

describe('token sources', () => {
  it('picks the source from the configuration', () => {
    expect(createTokenSource({ ...config, devMode: true }).kind).toBe('redirect');
    expect(createTokenSource({ ...config, enabled: false, devMode: true }).kind).toBe('manual');
    expect(createTokenSource({ ...config, enabled: false, devMode: false }).kind).toBe('unavailable');
    expect(createUnavailableTokenSource().isCallback(new URL('https://system.test/auth/callback'))).toBe(false);
    expect(createDevTokenSource().isCallback(new URL('https://system.test/auth/callback'))).toBe(false);
  });

  it('recognizes only the configured redirect path as the callback', () => {
    const source = createOidcTokenSource(config, { userManager: {} });
    expect(source.isCallback(new URL('https://system.test/auth/callback?code=1'))).toBe(true);
    expect(source.isCallback(new URL('https://system.test/'))).toBe(false);
  });

  it('starts the redirect with the state and returns the access token, subject and expiry, then forgets the user', async () => {
    const manager = {
      signinRedirect: vi.fn(async () => {}),
      signinCallback: vi.fn(async () => ({ access_token: 'AT', id_token: 'IDT', expires_at: 1_800_000_000, profile: { sub: 'u-1' }, state: { returnTo: '/x' } })),
      removeUser: vi.fn(async () => {}),
    };
    const source = createOidcTokenSource(config, { userManager: manager });
    await source.beginSignIn({ returnTo: '/x' });
    expect(manager.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: '/x' } });
    const result = await source.completeSignIn(new URL('https://system.test/auth/callback?code=1'));
    expect(result).toEqual({ accessToken: 'AT', expiresAt: '2027-01-15T08:00:00.000Z', subject: 'u-1', state: { returnTo: '/x' }, renewable: false });
    expect(manager.removeUser).toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain('IDT'); // the ID token is not kept
  });

  it('keeps the user (for its refresh token) in the in-memory manager only when the issuer sent one, and renews through it', async () => {
    const manager = {
      signinCallback: vi.fn(async () => ({ access_token: 'AT', refresh_token: 'RT-1', expires_at: 1_800_000_000, profile: { sub: 'u-1' }, state: {} })),
      signinSilent: vi.fn(async () => ({ access_token: 'AT-2', refresh_token: 'RT-2', expires_at: 1_800_000_600, profile: { sub: 'u-1' } })),
      revokeTokens: vi.fn(async () => {}),
      removeUser: vi.fn(async () => {}),
    };
    const source = createOidcTokenSource(config, { userManager: manager });
    const first = await source.completeSignIn(new URL('https://system.test/auth/callback?code=1'));
    expect(first.renewable).toBe(true);
    expect(JSON.stringify(first)).not.toContain('RT-1'); // the refresh token never leaves the manager
    expect(manager.removeUser).not.toHaveBeenCalled();
    const renewed = await source.renew();
    expect(renewed).toEqual({ accessToken: 'AT-2', expiresAt: '2027-01-15T08:10:00.000Z', subject: 'u-1', renewable: true });
    expect(JSON.stringify(renewed)).not.toContain('RT-2');
    await source.signOut();
    expect(manager.revokeTokens).toHaveBeenCalledWith(['refresh_token']);
    expect(manager.removeUser).toHaveBeenCalled();
  });

  it('sign-out still drops the user when revocation fails', async () => {
    const manager = { revokeTokens: vi.fn(async () => { throw new Error('no revocation endpoint'); }), removeUser: vi.fn(async () => {}) };
    await createOidcTokenSource(config, { userManager: manager }).signOut();
    expect(manager.removeUser).toHaveBeenCalled();
  });

  describe('endSession (D6 full sign-out)', () => {
    const signedInManager = (overrides = {}) => ({
      signinCallback: vi.fn(async () => ({ access_token: 'AT', id_token: 'IDT-1', refresh_token: 'RT-1', expires_at: 1_800_000_000, profile: { sub: 'u-1' }, state: {} })),
      revokeTokens: vi.fn(async () => {}),
      removeUser: vi.fn(async () => {}),
      signoutRedirect: vi.fn(async () => {}),
      ...overrides,
    });
    const callback = new URL('https://system.test/auth/callback?code=1');

    it('revokes, drops the user, then redirects with the ID token hint and the post-logout URI, in that order', async () => {
      const manager = signedInManager();
      const source = createOidcTokenSource(config, { userManager: manager });
      await source.completeSignIn(callback);
      await source.endSession();
      expect(manager.signoutRedirect).toHaveBeenCalledWith({ id_token_hint: 'IDT-1', post_logout_redirect_uri: 'https://system.test/' });
      const order = (fn) => fn.mock.invocationCallOrder[0];
      expect(order(manager.revokeTokens)).toBeLessThan(order(manager.removeUser));
      expect(order(manager.removeUser)).toBeLessThan(order(manager.signoutRedirect));
    });

    it('still redirects when revocation fails', async () => {
      const manager = signedInManager({ revokeTokens: vi.fn(async () => { throw new Error('offline'); }) });
      const source = createOidcTokenSource(config, { userManager: manager });
      await source.completeSignIn(callback);
      await source.endSession();
      expect(manager.signoutRedirect).toHaveBeenCalledWith({ id_token_hint: 'IDT-1', post_logout_redirect_uri: 'https://system.test/' });
    });

    it('keeps the ID token of a non-renewable session in the source (memory) for the hint', async () => {
      const manager = signedInManager({ signinCallback: vi.fn(async () => ({ access_token: 'AT', id_token: 'IDT-2', expires_at: 1_800_000_000, profile: { sub: 'u-1' }, state: {} })) });
      const source = createOidcTokenSource(config, { userManager: manager });
      const result = await source.completeSignIn(callback);
      expect(JSON.stringify(result)).not.toContain('IDT-2');
      await source.endSession();
      expect(manager.signoutRedirect).toHaveBeenCalledWith({ id_token_hint: 'IDT-2', post_logout_redirect_uri: 'https://system.test/' });
    });

    it('uses the ID token of the latest renewal', async () => {
      const manager = signedInManager({ signinSilent: vi.fn(async () => ({ access_token: 'AT-2', id_token: 'IDT-3', refresh_token: 'RT-2', expires_at: 1_800_000_600, profile: { sub: 'u-1' } })) });
      const source = createOidcTokenSource(config, { userManager: manager });
      await source.completeSignIn(callback);
      await source.renew();
      await source.endSession();
      expect(manager.signoutRedirect.mock.calls[0][0].id_token_hint).toBe('IDT-3');
    });

    it('redirects without a hint when no ID token is known, and a plain signOut() never redirects', async () => {
      const manager = signedInManager();
      const source = createOidcTokenSource(config, { userManager: manager });
      await source.signOut();
      expect(manager.signoutRedirect).not.toHaveBeenCalled();
      await source.endSession();
      expect(manager.signoutRedirect).toHaveBeenCalledWith({ post_logout_redirect_uri: 'https://system.test/' });
    });

    it('never writes the ID token to browser storage', async () => {
      const spy = vi.spyOn(Storage.prototype, 'setItem');
      const source = createOidcTokenSource(config, { userManager: signedInManager() });
      await source.completeSignIn(callback);
      expect(spy.mock.calls.flat().join(' ')).not.toContain('IDT-1');
      spy.mockRestore();
    });
  });

  it('a renewal without an access token fails', async () => {
    const manager = { signinSilent: vi.fn(async () => ({})) };
    await expect(createOidcTokenSource(config, { userManager: manager }).renew()).rejects.toThrow(/access token/);
  });

  it('fails when the issuer returns no access token', async () => {
    const manager = { signinCallback: vi.fn(async () => ({ id_token: 'IDT' })), removeUser: vi.fn() };
    await expect(createOidcTokenSource(config, { userManager: manager }).completeSignIn(new URL('https://system.test/auth/callback'))).rejects.toThrow(/access token/);
    expect(manager.removeUser).not.toHaveBeenCalled();
  });
});
