import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { createStubBackend, fail, meResponse, ok } from '@common/testing/stub-backend.js';
import App from './App.jsx';
import { createAppServices } from './services.js';


function redirectSource({ expiresInMs = 900_000 } = {}) {
  return {
    kind: 'redirect',
    isCallback: (url) => url.pathname === '/auth/callback',
    beginSignIn: vi.fn(async () => {}),
    completeSignIn: vi.fn(async () => ({ accessToken: 'AT-1', expiresAt: new Date(Date.now() + expiresInMs).toISOString(), subject: 'i1', state: { returnTo: '/' } })),
    signOut: vi.fn(async () => {}),
  };
}

function mount({ handlers, tokenSource = redirectSource(), path = '/' }) {
  globalThis.history.replaceState(null, '', path);
  const stub = createStubBackend(handlers);
  const services = createAppServices({ env: { VITE_API_BASE_URL: '/api' }, fetchImpl: stub.fetchImpl, tokenSource });
  const view = render(<App services={services} />);
  return { stub, services, tokenSource, ...view };
}

beforeEach(() => { vi.useRealTimers(); });
afterEach(cleanup);

describe('sign-in (stubbed backend and issuer)', () => {
  it('anonymous: shows the sign-in page, makes no API call, starts the redirect on click', async () => {
    const { stub, tokenSource, container } = mount({ handlers: {} });
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue to sign in' }));
    expect(tokenSource.beginSignIn).toHaveBeenCalledWith({ returnTo: '/' });
    expect(stub.calls).toEqual([]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('callback: signs in, loads /iam/me with the bearer token, shows the identity summary', async () => {
    const seen = [];
    const { stub, container } = mount({
      path: '/auth/callback?code=c&state=s',
      handlers: { 'GET /iam/me': (request) => { seen.push(request.headers.get('Authorization')); return ok(meResponse({ platformPermissions: ['platform.search.read'] })); } },
    });
    expect(await screen.findByText(/Platform permissions: 1/)).toBeTruthy();
    expect(seen).toEqual(['Bearer AT-1']);
    expect(stub.unexpected).toEqual([]);
    expect(globalThis.location.pathname).toBe('/');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a person without MFA is a valid session with no platform grants', async () => {
    mount({ path: '/auth/callback?code=c', handlers: { 'GET /iam/me': ok(meResponse({ mfaEnabled: false })) } });
    expect(await screen.findByText(/Platform permissions: 0/)).toBeTruthy();
    expect(screen.getByText(/Multi-factor authentication is not enabled/)).toBeTruthy();
  });

  it('shows the request reference when /iam/me fails and retries on request', async () => {
    let calls = 0;
    mount({
      path: '/auth/callback?code=c',
      handlers: {
        'GET /iam/me': () => {
          calls += 1;
          return calls <= 3 ? new Response(JSON.stringify({ data: null, errors: [{ code: 'INTERNAL_ERROR', message: 'x' }] }), { status: 500, headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req-77' } }) : ok(meResponse());
        },
      },
    });
    expect(await screen.findByText(/Reference: req-77/, {}, { timeout: 10_000 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Platform permissions:/)).toBeTruthy();
  }, 20_000);

  it('a callback the issuer rejects returns to sign-in with an explanation', async () => {
    const tokenSource = redirectSource();
    tokenSource.completeSignIn = vi.fn(async () => { throw new Error('invalid_grant'); });
    mount({ path: '/auth/callback?error=x', handlers: {}, tokenSource });
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Sign-in could not be completed. Try again.');
    expect(globalThis.location.pathname).toBe('/');
  });

  it('an expired session returns to sign-in with the notice, and no token is left', async () => {
    const { services } = mount({ path: '/auth/callback?code=c', handlers: { 'GET /iam/me': ok(meResponse()) }, tokenSource: redirectSource({ expiresInMs: 6_000 }) });
    await screen.findByText(/Platform permissions:/);
    await waitFor(() => expect(screen.getByRole('status')).toBeTruthy(), { timeout: 4000 });
    expect(screen.getByText('Your session expired. Sign in again to continue.')).toBeTruthy();
    expect(services.sessionStore.getAccessToken()).toBeNull();
    expect(services.queryClient.getQueryCache().getAll()).toEqual([]);
  }, 10_000);

  it('a 401 from the API ends the session', async () => {
    const { services } = mount({ path: '/auth/callback?code=c', handlers: { 'GET /iam/me': fail(401, 'UNAUTHORIZED', 'expired') } });
    await waitFor(() => expect(services.sessionStore.getSnapshot().status).toBe('expired'));
    expect(await screen.findByText('Your session expired. Sign in again to continue.')).toBeTruthy();
  });

  it('sign out clears the cache and shows the signed-out notice', async () => {
    const { services } = mount({ path: '/auth/callback?code=c', handlers: { 'GET /iam/me': ok(meResponse()) } });
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText(/You signed out of this app/)).toBeTruthy();
    expect(services.queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it('never writes the token to Storage, cookies or the URL; a new app instance starts signed out', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    mount({ path: '/auth/callback?code=c', handlers: { 'GET /iam/me': ok(meResponse()) } });
    await screen.findByText(/Platform permissions:/);
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('AT-1');
    expect(globalThis.location.href).not.toContain('AT-1');
    setItem.mockRestore();
    cleanup();
    mount({ path: '/', handlers: {} });
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  });
});

