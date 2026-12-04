import { describe, expect, it } from 'vitest';
import { readApiConfig, readOidcConfig } from './env.js';

describe('readApiConfig', () => {
  it('defaults to the same-origin /api path', () => {
    expect(readApiConfig({})).toEqual({ baseUrl: '/api' });
    expect(readApiConfig({ VITE_API_BASE_URL: '  ' })).toEqual({ baseUrl: '/api' });
  });

  it('uses VITE_API_BASE_URL without trailing slashes', () => {
    expect(readApiConfig({ VITE_API_BASE_URL: 'https://gateway.example.test/v1/' })).toEqual({
      baseUrl: 'https://gateway.example.test/v1',
    });
  });
});

describe('readOidcConfig', () => {
  it('is disabled until both issuer and client id are set', () => {
    expect(readOidcConfig({}, 'https://system.test').enabled).toBe(false);
    expect(readOidcConfig({ VITE_OIDC_ISSUER: 'https://idp.test' }, 'https://system.test').enabled).toBe(false);
  });

  it('builds the callback URL from the origin and defaults the scope', () => {
    const config = readOidcConfig(
      { VITE_OIDC_ISSUER: ' https://idp.test/realms/mnd/ ', VITE_OIDC_CLIENT_ID: 'mnd-system' },
      'https://system.test',
    );
    expect(config).toEqual({
      enabled: true,
      issuer: 'https://idp.test/realms/mnd',
      clientId: 'mnd-system',
      scope: 'openid email profile',
      redirectUri: 'https://system.test/auth/callback',
      postLogoutRedirectUri: 'https://system.test/',
      devMode: false,
    });
  });

  it('the post-logout redirect URI defaults to the app root and can be set (D6)', () => {
    const base = { VITE_OIDC_ISSUER: 'https://idp.test', VITE_OIDC_CLIENT_ID: 'c' };
    expect(readOidcConfig(base, 'https://system.test').postLogoutRedirectUri).toBe('https://system.test/');
    expect(readOidcConfig({ ...base, VITE_OIDC_POST_LOGOUT_REDIRECT_URI: ' https://system.test/bye ' }, 'https://system.test').postLogoutRedirectUri).toBe('https://system.test/bye');
  });
});

describe('readEnvironmentLabel', () => {
  it('trims the label and is empty when unset', async () => {
    const { readEnvironmentLabel } = await import('./env.js');
    expect(readEnvironmentLabel({ VITE_ENVIRONMENT_LABEL: ' Staging ' })).toBe('Staging');
    expect(readEnvironmentLabel({})).toBe('');
  });
});
