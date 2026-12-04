import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { PLATFORM_PERMISSIONS } from '@common/testing/platform-permissions.js';
import { renderApp } from '../testing/render-app.jsx';
import { protectedRoutes } from './route-table.js';

afterEach(cleanup);

const sample = (path) => path.replace(/:\w+/g, 'x_1');
const rulesNeedingCode = protectedRoutes.filter((r) => r.access.kind !== 'session');
const codesOf = (rule) => (rule.kind === 'platform' ? rule.anyOf : (rule.rules ?? []).flatMap(codesOf));

describe('cutover switch on, screen not built yet', () => {
  it.each(['/security/mfa-reset', '/security/clients'])('%s: a person with the code sees the planned state, not a broken page', async (path) => {
    const { stub, container } = renderApp({ path, iamLive: true });
    expect(await screen.findByRole('heading', { level: 2, name: 'Not available yet' })).toBeTruthy();
    expect(screen.getByText('This screen is planned and not built yet.')).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me']);
    expect(stub.unexpected).toEqual([]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('a person without the code is still denied', async () => {
    renderApp({ path: '/security/mfa-reset', iamLive: true, me: { platformPermissions: PLATFORM_PERMISSIONS.filter((c) => c !== 'platform.iam.mfa.reset') } });
    expect(await screen.findByText("You don't have access to this page")).toBeTruthy();
  });
});

describe('route access', () => {
  it.each(rulesNeedingCode.map((r) => [r.path, r]))('%s: a person without the code is denied and no request is made for it', async (_path, entry) => {
    const needed = new Set(codesOf(entry.access));
    const { stub, router, container } = renderApp({
      path: sample(entry.path),
      me: { platformPermissions: PLATFORM_PERMISSIONS.filter((c) => !needed.has(c)) },
    });
    expect(await screen.findByText("You don't have access to this page")).toBeTruthy();
    expect(router.state.location.pathname).toBe(entry.path);
    expect(stub.calls).toEqual(['GET /iam/me']);
    expect(stub.unexpected).toEqual([]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it.each(rulesNeedingCode.map((r) => [r.path, r]))('%s: a person with an empty grant list is sent to the MFA explanation', async (_path, entry) => {
    const { router } = renderApp({ path: sample(entry.path), me: { mfaEnabled: false } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Set up multi-factor authentication' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/enroll-mfa');
  });

  it('a person with MFA but no platform role gets the "no permissions" explanation, not a bare denial', async () => {
    renderApp({ path: '/ui-defaults', me: { platformPermissions: [] } });
    expect(await screen.findByRole('heading', { level: 2, name: 'No platform permissions' })).toBeTruthy();
  });

  it('session-only states stay reachable with an empty grant list', async () => {
    renderApp({ path: '/enroll-mfa', me: { mfaEnabled: false } });
    expect(await screen.findByRole('heading', { level: 1, name: 'Multi-factor authentication' })).toBeTruthy();
  });

  it('an unavailable route with the right code explains the gate and its tracking id, and calls nothing else', async () => {
    const { stub, container } = renderApp({ path: '/security/mfa-reset' });
    expect(await screen.findByRole('heading', { level: 2, name: 'Not available yet' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'MFA reset' })).toBeTruthy();
    expect(screen.getByText(/SYS-021\/SYS-022 \[CUTOVER\]/)).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me']);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('while /iam/me loads, a permission route waits instead of flashing a denial', async () => {
    renderApp({ path: '/security/clients' });
    expect(await screen.findByRole('heading', { level: 2, name: 'Not available yet' })).toBeTruthy();
    expect(screen.queryByText("You don't have access to this page")).toBeNull();
  });

  it('an unknown address shows the not-found page inside the signed-in area', async () => {
    renderApp({ path: '/nothing-here' });
    expect(await screen.findByRole('heading', { level: 2, name: 'Page not found' })).toBeTruthy();
  });

  it('the page title (h1) comes from the route table', async () => {
    renderApp({ path: '/' });
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Platform home'));
  });
});
