import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../testing/render-app.jsx';
import { axeViolations } from '@common/testing/a11y.js';
import { dashboardSummaryResponse, fail, ok } from '@common/testing/stub-backend.js';

const SUMMARY = 'GET /system/dashboard/summary';
const card = (name) => waitFor(() => within(screen.getByRole("main")).getByRole("region", { name }));
const noCard = (name) => within(screen.getByRole("main")).queryByRole("region", { name });
const home = () => screen.findByRole('heading', { level: 1, name: 'Platform home' });

describe('platform home (SYS-011)', () => {
  afterEach(cleanup);

  it('shows one card per section the backend returned, with the generation time, and no links to other screens', async () => {
    const { stub, container } = renderApp({});
    await home();
    const workflows = within(await card('Workflows'));
    expect(workflows.getByText('Failed runs').nextSibling.textContent).toContain('2');
    expect(workflows.getByText('Needs attention')).toBeTruthy();
    expect(workflows.getByText('Running').nextSibling.textContent).toBe('5');
    const notifications = within(within(screen.getByRole("main")).getByRole("region", { name: "Notification delivery" }));
    expect(notifications.getByText('Pending for more than 1 hour').nextSibling.textContent).toContain('3');
    const search = within(within(screen.getByRole("main")).getByRole("region", { name: "Search" }));
    expect(search.getByText('Active index version').nextSibling.textContent).toBe('ACTIVE');
    expect(search.getByText('Last synchronisation error').nextSibling.textContent).toBe('None');
    expect(screen.getByText(/Updated at 4 Dec 2026/)).toBeTruthy();
    expect(within(screen.getByRole('main')).queryAllByRole('link')).toEqual([]);
    expect(stub.calls).toEqual(['GET /iam/me', 'GET /system/dashboard/summary']);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('shows a failing search sync and an oldest failed run as text, not only colour', async () => {
    renderApp({ handlers: { [SUMMARY]: ok(dashboardSummaryResponse({ search: { activeVersionStatus: null, lastSyncError: 'timeout talking to the index', lastSyncAt: null } })) } });
    const search = within(await card('Search'));
    expect(search.getByText('timeout talking to the index')).toBeTruthy();
    expect(search.getByText('Active index version').nextSibling.textContent).toBe('None');
    expect(search.getByText('Last synchronisation').nextSibling.textContent).toBe('Never');
  });

  it('renders only the sections returned (the backend omits what the caller may not read)', async () => {
    renderApp({
      me: { platformPermissions: ['platform.search.read'] },
      handlers: { [SUMMARY]: ok({ generatedAt: '2026-12-04T08:00:00Z', search: dashboardSummaryResponse().search }) },
    });
    await card("Search");
    expect(noCard('Workflows')).toBeNull();
    expect(noCard("Notification delivery")).toBeNull();
  });

  it('makes no summary call for a person whose grants unlock no section', async () => {
    const { stub } = renderApp({ me: { platformPermissions: ['platform.catalog.read'] } });
    expect(await screen.findByRole('heading', { level: 2, name: 'No operational summary for your access' })).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me']);
  });

  it('a person without MFA has no grants: the same explanation, no summary call', async () => {
    const { stub } = renderApp({ me: { mfaEnabled: false } });
    expect(await screen.findByRole('heading', { level: 2, name: 'No operational summary for your access' })).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me']);
  });

  it('a 403 from the backend is an access error, not an empty home', async () => {
    renderApp({ handlers: { [SUMMARY]: fail(403, 'FORBIDDEN', 'no') } });
    expect(await screen.findByText('Access denied.')).toBeTruthy();
    expect(noCard('Workflows')).toBeNull();
  });

  it('Refresh reads the summary again and shows the new time', async () => {
    let n = 0;
    const { stub } = renderApp({
      handlers: { [SUMMARY]: () => { n += 1; return ok(dashboardSummaryResponse({ generatedAt: n === 1 ? '2026-12-04T08:00:00Z' : '2026-12-06T09:30:00Z' })); } },
    });
    await screen.findByText(/Updated at 4 Dec 2026/);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(screen.getByText(/Updated at 6 Dec 2026/)).toBeTruthy());
    expect(stub.calls.filter((c) => c === SUMMARY)).toHaveLength(2);
  });

  it('an answer with no sections says so', async () => {
    renderApp({ handlers: { [SUMMARY]: ok({ generatedAt: '2026-12-04T08:00:00Z' }) } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Nothing to show' })).toBeTruthy();
  });

  describe("MFA setup call to action (run 13)", () => {
    afterEach(() => vi.unstubAllEnvs());
    const cta = () => screen.queryByRole("link", { name: "Set up multi-factor authentication", exact: true });

    it("a person without a factor gets a prominent link to the setup page; no automatic redirect", async () => {
      vi.stubEnv("VITE_IAM_ROUTES_LIVE", "true");
      renderApp({ me: { mfaEnabled: false } });
      await home();
      const link = await screen.findByRole("link", { name: "Set up multi-factor authentication", exact: true });
      expect(link.getAttribute("href")).toBe("/enroll-mfa");
      fireEvent.click(link);
      expect(await screen.findByRole("heading", { level: 1, name: "Multi-factor authentication" })).toBeTruthy();
      expect(await screen.findByRole("button", { name: "Start setup" })).toBeTruthy();
    });

    it("with the IAM routes off the same link opens the guidance page", async () => {
      vi.stubEnv("VITE_IAM_ROUTES_LIVE", "");
      renderApp({ me: { mfaEnabled: false } });
      fireEvent.click(await screen.findByRole("link", { name: "Set up multi-factor authentication", exact: true }));
      expect(await screen.findByRole("heading", { level: 2, name: "Set up multi-factor authentication" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Start setup" })).toBeNull();
    });

    it("a person with a factor sees no call to action, in the page or in the Account menu", async () => {
      renderApp({ me: { mfaEnabled: true } });
      await home();
      await card("Workflows");
      expect(cta()).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Account" }));
      expect(screen.queryByRole("link", { name: "Multi-factor authentication setup", exact: true })).toBeNull();
    });

    it("the Account menu offers the setup page to a person without a factor", async () => {
      renderApp({ me: { mfaEnabled: false } });
      await screen.findByRole("link", { name: "Set up multi-factor authentication", exact: true });
      fireEvent.click(screen.getByRole("button", { name: "Account" }));
      const item = await screen.findByRole("link", { name: "Multi-factor authentication setup", exact: true });
      expect(item.getAttribute("href")).toBe("/enroll-mfa");
    });
  });
});
