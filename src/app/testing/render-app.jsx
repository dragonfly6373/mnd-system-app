// Test helper (never imported by app code): renders the whole app (providers, session, router) over a strict stub backend.
import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { createMemoryRouter } from 'react-router';
import { createStubBackend, dashboardSummaryResponse, meResponse, ok, text } from '@common/testing/stub-backend.js';
import App from '../App.jsx';
import { buildProtectedRoutes } from '../routes/route-table.js';
import { buildRoutes } from '../routes/router.jsx';
import { createAppServices } from '../services.js';

/** A redirect-kind token source that "returns from the issuer" with a token valid for `expiresInMs`. */
export function fakeIssuer({ returnTo = '/', expiresInMs = 900_000 } = {}) {
  return {
    kind: 'redirect',
    isCallback: (url) => url.pathname === '/auth/callback',
    beginSignIn: vi.fn(async () => {}),
    completeSignIn: vi.fn(async () => ({
      accessToken: 'AT-1',
      expiresAt: new Date(Date.now() + expiresInMs).toISOString(),
      subject: 'i1',
      state: { returnTo },
    })),
    signOut: vi.fn(async () => {}),
    endSession: vi.fn(async () => {}),
  };
}

/**
 * @param {object} options
 * @param {Record<string, Response|Function>} [options.handlers]  strict stub answers ("METHOD /path")
 * @param {string} [options.path]  where the person ends up after sign-in (signedIn) or where they open the app
 * @param {boolean} [options.signedIn]  start from the issuer callback so a session exists
 * @param {object} [options.me]  options for meResponse(); also stubs GET /iam/me unless handlers has it
 * @param {number} [options.expiresInMs]
 * @param {boolean} [options.iamLive]  build the route table with the IAM cutover switch on (default: the build-time value)
 * @param {ReturnType<typeof fakeIssuer>} [options.tokenSource]  replaces the fake issuer
 */
export function renderApp({ handlers = {}, path = '/', signedIn = true, me, expiresInMs, tokenSource: provided, iamLive } = {}) {
  const entry = signedIn ? '/auth/callback?code=c&state=s' : path;
  globalThis.history.replaceState(null, '', entry);
  const stub = createStubBackend({ ...(signedIn && !handlers['GET /iam/me'] ? { 'GET /iam/me': ok(meResponse(me)) } : {}),
    ...(signedIn && !handlers["GET /system/dashboard/summary"] ? { "GET /system/dashboard/summary": ok(dashboardSummaryResponse()) } : {}),
    // The footer chip reads GET /health on every signed-in page; `stub.calls` below leaves it out (see `allCalls`).
    ...(signedIn && !handlers["GET /health"] ? { "GET /health": text("ok") } : {}),
    ...handlers,
  });
  const tokenSource = provided ?? fakeIssuer({ returnTo: path, expiresInMs });
  const services = createAppServices({ env: { VITE_API_BASE_URL: '/api' }, fetchImpl: stub.fetchImpl, tokenSource });
  const router = createMemoryRouter(iamLive === undefined ? buildRoutes() : buildRoutes(buildProtectedRoutes(iamLive)), { initialEntries: [entry] });
  const view = render(<App services={services} router={router} />);
  const visible = Object.create(stub, { calls: { get: () => stub.calls.filter((call) => call !== "GET /health") }, allCalls: { get: () => stub.calls } });
  return { stub: visible, services, tokenSource, router, ...view };
}
