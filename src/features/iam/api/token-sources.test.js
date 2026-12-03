import { describe, expect, it, vi } from 'vitest';
import { createDevTokenSource, createOidcTokenSource, createTokenSource, createUnavailableTokenSource } from './token-sources.js';

const config = { enabled: true, issuer: 'https://iam.test', clientId: 'system-web', scope: 'openid email profile', redirectUri: 'https://system.test/auth/callback', devMode: false };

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
    expect(result).toEqual({ accessToken: 'AT', expiresAt: '2027-01-15T08:00:00.000Z', subject: 'u-1', state: { returnTo: '/x' } });
    expect(manager.removeUser).toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain('IDT'); // the ID token is not kept
  });

  it('fails when the issuer returns no access token', async () => {
    const manager = { signinCallback: vi.fn(async () => ({ id_token: 'IDT' })), removeUser: vi.fn() };
    await expect(createOidcTokenSource(config, { userManager: manager }).completeSignIn(new URL('https://system.test/auth/callback'))).rejects.toThrow(/access token/);
    expect(manager.removeUser).not.toHaveBeenCalled();
  });
});
