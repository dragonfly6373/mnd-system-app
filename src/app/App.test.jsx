import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, ok, meResponse } from '@common/testing/stub-backend.js';
import { fakeIssuer, renderApp } from './testing/render-app.jsx';

afterEach(cleanup);

describe('sign-in (stubbed backend and issuer)', () => {
  it('anonymous: sends any protected path to sign-in, makes no API call, starts the redirect with the return path', async () => {
    const { stub, tokenSource, container, router } = renderApp({ signedIn: false, path: '/security/clients?x=1' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/login');
    fireEvent.click(screen.getByRole('button', { name: 'Continue to sign in' }));
    expect(tokenSource.beginSignIn).toHaveBeenCalledWith({ returnTo: '/security/clients?x=1' });
    expect(stub.calls).toEqual([]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('callback: signs in, loads /iam/me with the bearer token, lands on the return path', async () => {
    const seen = [];
    const { stub, router } = renderApp({
      path: '/',
      handlers: { 'GET /iam/me': (request) => { seen.push(request.headers.get('Authorization')); return ok(meResponse({ platformPermissions: ['platform.search.read'] })); } },
    });
    expect(await screen.findByText(/Platform permissions: 1/)).toBeTruthy();
    expect(seen).toEqual(['Bearer AT-1']);
    expect(router.state.location.pathname).toBe('/');
    expect(stub.unexpected).toEqual([]);
  });

  it('a person without MFA is a valid session with no platform grants', async () => {
    renderApp({ me: { mfaEnabled: false } });
    expect(await screen.findByText(/Platform permissions: 0/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Set up multi-factor authentication" })).toBeTruthy();
  });

  it('shows the request reference when /iam/me fails and retries on request', async () => {
    let calls = 0;
    renderApp({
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
    const tokenSource = fakeIssuer();
    tokenSource.completeSignIn.mockRejectedValue(new Error('invalid_grant'));
    const { router, stub } = renderApp({ tokenSource, handlers: {} });
    expect((await screen.findByRole('alert')).textContent).toBe('Sign-in could not be completed. Try again.');
    expect(router.state.location.pathname).toBe('/login');
    expect(stub.calls).toEqual([]);
  });

  it('an expired session returns to sign-in with the notice, and no token or data is left', async () => {
    const { services } = renderApp({ expiresInMs: 6_000 });
    await screen.findByText(/Platform permissions:/);
    expect(await screen.findByText('Your session expired. Sign in again to continue.', {}, { timeout: 4000 })).toBeTruthy();
    expect(services.sessionStore.getAccessToken()).toBeNull();
    expect(services.queryClient.getQueryCache().getAll()).toEqual([]);
  }, 10_000);

  it('a 401 from the API ends the session', async () => {
    const { services } = renderApp({ handlers: { 'GET /iam/me': fail(401, 'UNAUTHORIZED', 'expired') } });
    await waitFor(() => expect(services.sessionStore.getSnapshot().status).toBe('expired'));
    expect(await screen.findByText('Your session expired. Sign in again to continue.')).toBeTruthy();
  });

  it('a 401 for the current token renews once and retries once with the new token (renewal race)', async () => {
    const tokenSource = fakeIssuer();
    const first = tokenSource.completeSignIn.getMockImplementation();
    tokenSource.completeSignIn.mockImplementation(async (url) => ({ ...(await first(url)), renewable: true }));
    tokenSource.renew = vi.fn(async () => ({ accessToken: 'AT-2', expiresAt: new Date(Date.now() + 900_000).toISOString(), subject: 'i1', renewable: true }));
    const bearers = [];
    const { services } = renderApp({
      tokenSource,
      handlers: {
        'GET /iam/me': (request) => {
          bearers.push(request.headers.get('Authorization'));
          return bearers.length === 1 ? fail(401, 'UNAUTHORIZED', 'expired') : ok(meResponse());
        },
      },
    });
    expect(await screen.findByText(/Platform permissions:/)).toBeTruthy();
    expect(bearers).toEqual(['Bearer AT-1', 'Bearer AT-2']);
    expect(tokenSource.renew).toHaveBeenCalledTimes(1);
    expect(services.sessionStore.getSnapshot().status).toBe('authenticated');
  });

  it('sign out clears the cache and shows the signed-out notice at sign-in', async () => {
    const { services, router } = renderApp({});
    fireEvent.click(await screen.findByRole('button', { name: 'Account' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText(/You signed out of this app/)).toBeTruthy();
    expect(router.state.location.pathname).toBe('/login');
    expect(services.sessionStore.getAccessToken()).toBeNull();
    expect(services.queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it('sign out asks the issuer to end its session after the local session and the cache are gone (D6)', async () => {
    const tokenSource = fakeIssuer();
    const { services } = renderApp({ tokenSource });
    const seen = [];
    tokenSource.endSession.mockImplementation(async () => {
      seen.push({ token: services.sessionStore.getAccessToken(), cached: services.queryClient.getQueryCache().getAll().length });
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Account' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(tokenSource.endSession).toHaveBeenCalledTimes(1));
    expect(seen).toEqual([{ token: null, cached: 0 }]);
  });

  it('never writes the token to Storage, cookies or the URL', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    renderApp({});
    await screen.findByText(/Platform permissions:/);
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('AT-1');
    expect(globalThis.location.href).not.toContain('AT-1');
    setItem.mockRestore();
  });
});

