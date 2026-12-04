import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { renderApp } from '../testing/render-app.jsx';
import { protectedRoutes } from '../routes/route-table.js';

afterEach(cleanup);

describe('application shell', () => {
  it('renders the skip link, main navigation from the route table, the account menu and the status footer', async () => {
    const { container } = renderApp({ path: '/' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Platform home', 'UI defaults', 'Event outbox', 'Publishable keys']);
    expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe('#main-content');
    expect(screen.getByRole('button', { name: 'Account' })).toBeTruthy();
    expect(screen.getByRole('contentinfo', { name: 'Application status' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('shows the person and the session end in the account menu, with sign out', async () => {
    renderApp({ path: '/' });
    fireEvent.click(await screen.findByRole('button', { name: 'Account' }));
    expect(await screen.findByText(/Signed in as staff@example.test/)).toBeTruthy();
    expect(screen.getByText(/Your session ends at/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
  });

  it('sets the document title from the route table', async () => {
    renderApp({ path: '/enroll-mfa' });
    await screen.findByRole('heading', { level: 1, name: 'Multi-factor authentication' });
    expect(document.title).toBe('Multi-factor authentication · MND System');
  });

  it('the phone menu toggle opens and closes the navigation and Escape returns focus to it', async () => {
    renderApp({ path: '/' });
    const toggle = await screen.findByRole('button', { name: 'Menu' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    const closeToggle = screen.getByRole('button', { name: 'Close menu' });
    expect(closeToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('navigation', { name: 'Main' }).className).toContain('app-nav--open');
    fireEvent.keyDown(screen.getByRole('navigation', { name: 'Main' }), { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menu' }));
  });

  it('pages never render their own h1: exactly one h1 per route, the shell title', async () => {
    for (const entry of protectedRoutes.filter((r) => r.access.kind === 'session' || r.unavailable)) {
      const { container, unmount } = renderApp({ path: entry.path });
      await screen.findByRole('heading', { level: 1, name: entry.title });
      expect(container.querySelectorAll('h1'), entry.path).toHaveLength(1);
      unmount();
      cleanup();
    }
  });

  it('the not-found page keeps the shell navigation', async () => {
    renderApp({ path: '/nothing-here' });
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Page not found' })).toBeTruthy();
  });
});
