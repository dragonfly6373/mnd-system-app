// React StrictMode runs initialisers and effects twice in development. The issuer callback (a single-use code) must
// still be processed exactly once per page load (review finding, run 8).
import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStubBackend, dashboardSummaryResponse, meResponse, ok, text } from '@common/testing/stub-backend.js';
import { fakeIssuer } from './testing/render-app.jsx';

const hoisted = vi.hoisted(() => ({ tokenSource: null, created: 0 }));

vi.mock('./services.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    createAppServices: (options) => {
      hoisted.created += 1;
      const stub = createStubBackend({
        'GET /iam/me': ok(meResponse()),
        'GET /system/dashboard/summary': ok(dashboardSummaryResponse()),
        'GET /health': text('ok'),
      });
      return actual.createAppServices({ ...options, env: { VITE_API_BASE_URL: '/api' }, fetchImpl: stub.fetchImpl, tokenSource: hoisted.tokenSource });
    },
  };
});

vi.mock('./routes/router.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, createAppRouter: () => createMemoryRouter(actual.buildRoutes(), { initialEntries: ['/auth/callback?code=c&state=s'] }) };
});

const { default: App } = await import('./App.jsx');
const { resetAppRuntimeForTests } = await import('./runtime.js');
const { createAppServices } = await import('./services.js');

beforeEach(() => {
  hoisted.created = 0;
  hoisted.tokenSource = fakeIssuer({ returnTo: '/' });
  resetAppRuntimeForTests();
  globalThis.history.replaceState(null, '', '/auth/callback?code=c&state=s');
});
afterEach(cleanup);

describe('App under React.StrictMode', () => {
  it('creates the services once and exchanges the callback code once', async () => {
    render(<StrictMode><App /></StrictMode>);
    expect(await screen.findByText(/Platform permissions:/)).toBeTruthy();
    expect(hoisted.created).toBe(1);
    expect(hoisted.tokenSource.completeSignIn).toHaveBeenCalledTimes(1);
  });

  it('with services passed in (tests), StrictMode still starts the session once', async () => {
    const services = createAppServices();
    const router = createMemoryRouter((await import('./routes/router.jsx')).buildRoutes(), { initialEntries: ['/auth/callback?code=c&state=s'] });
    hoisted.created = 0;
    render(<StrictMode><App services={services} router={router} /></StrictMode>);
    expect(await screen.findByText(/Platform permissions:/)).toBeTruthy();
    expect(hoisted.tokenSource.completeSignIn).toHaveBeenCalledTimes(1);
  });
});
