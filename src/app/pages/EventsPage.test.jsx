import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, paged } from '@common/testing/stub-backend.js';
import { renderApp } from '../testing/render-app.jsx';

const ev = (over = {}) => ({
  id: 'e-1', eventType: 'order.placed', payloadVersion: 1, aggregateType: 'Order', aggregateId: 'o-9', state: 'dead', attempts: 8,
  nextAttemptAt: null, lastError: 'ConnectException', createdAt: '2026-12-03T10:00:00Z', processedAt: null, ...over,
});
const page = () => screen.findByRole('heading', { level: 1, name: 'Event outbox' });
const NO_CONTENT = () => new Response(null, { status: 204 });

function setup({ rows = [ev(), ev({ id: 'e-2', state: 'processed', attempts: 1, lastError: null, processedAt: '2026-12-03T10:01:00Z' })], me, handlers = {}, total } = {}) {
  const urls = [];
  const view = renderApp({
    path: '/events',
    me,
    handlers: {
      'GET /system/events': (request) => { urls.push(new URL(request.url).search); return paged(rows, total ?? rows.length, 0, 20); },
      ...handlers,
    },
  });
  return { ...view, urls };
}

describe('event outbox screen (SYS-018)', () => {
  afterEach(cleanup);

  it('lists events with state, attempts and the last error as plain text, and offers requeue only for dead events', async () => {
    const { container, urls } = setup({ rows: [ev({ lastError: '<img src=x onerror=alert(1)>' }), ev({ id: 'e-2', state: 'processed', lastError: null })] });
    await page();
    const table = await screen.findByRole('table', { name: 'Outbox events, newest first' });
    expect(await within(table).findByText('<img src=x onerror=alert(1)>')).toBeTruthy();
    expect(table.querySelector('img')).toBeNull();
    expect(within(table).getAllByRole('button', { name: /^Requeue / })).toHaveLength(1);
    expect(within(table).getByRole('button', { name: 'Requeue order.placed e-1' })).toBeTruthy();
    expect(urls).toEqual(['?page=0&limit=20']);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('filters by state and type in the URL and reloads', async () => {
    const { urls } = setup();
    await page();
    fireEvent.change(await screen.findByRole('combobox', { name: 'State' }), { target: { value: 'dead' } });
    await waitFor(() => expect(urls.at(-1)).toBe('?page=0&limit=20&state=dead'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Event type' }), { target: { value: 'order.placed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => expect(urls.at(-1)).toBe('?page=0&limit=20&state=dead&type=order.placed'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter State: Dead' }));
    await waitFor(() => expect(urls.at(-1)).toBe('?page=0&limit=20&type=order.placed'));
  });

  it('pages with the offset', async () => {
    const { urls } = setup({ total: 45 });
    await page();
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    await waitFor(() => expect(urls.at(-1)).toBe('?page=1&limit=20'));
  });

  it('shows the empty state', async () => {
    setup({ rows: [] });
    expect(await screen.findByText('No events match these filters.')).toBeTruthy();
  });

  it('requeues after a confirmation, shows a toast and reloads the list', async () => {
    let requeued = false;
    const { stub } = setup({ handlers: { 'POST /system/events/e-1/requeue': () => { requeued = true; return NO_CONTENT(); } } });
    await page();
    fireEvent.click(await screen.findByRole('button', { name: 'Requeue order.placed e-1' }));
    const dialog = await screen.findByRole('dialog', { name: 'Requeue this event?' });
    expect(requeued).toBe(false);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Requeue event' }));
    expect(await screen.findByText('Event requeued')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(stub.calls.filter((c) => c === 'GET /system/events')).toHaveLength(2);
  });

  it('409: says the event was already handled, closes the dialog and reloads', async () => {
    const { stub } = setup({ handlers: { 'POST /system/events/e-1/requeue': () => fail(409, 'DOMAIN_CONFLICT', 'eventNotDead: e-1') } });
    await page();
    fireEvent.click(await screen.findByRole('button', { name: 'Requeue order.placed e-1' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Requeue event' }));
    expect(await screen.findByText('Already handled')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(stub.calls.filter((c) => c === 'GET /system/events')).toHaveLength(2);
  });

  it('404: says the event no longer exists and reloads', async () => {
    setup({ handlers: { 'POST /system/events/e-1/requeue': () => fail(404, 'NOT_FOUND', 'unknown') } });
    await page();
    fireEvent.click(await screen.findByRole('button', { name: 'Requeue order.placed e-1' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Requeue event' }));
    expect(await screen.findByText('Event not found')).toBeTruthy();
  });

  it('403 on requeue keeps the dialog and explains', async () => {
    setup({ handlers: { 'POST /system/events/e-1/requeue': () => fail(403, 'FORBIDDEN', 'no') } });
    await page();
    fireEvent.click(await screen.findByRole('button', { name: 'Requeue order.placed e-1' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Requeue event' }));
    expect(await within(dialog).findByText('You do not have permission to requeue events.')).toBeTruthy();
  });

  it('read-only (workflows.read without operate): list is shown, no requeue button', async () => {
    setup({ me: { platformPermissions: ['platform.workflows.read'] } });
    await page();
    await screen.findByRole('table', { name: 'Outbox events, newest first' });
    expect(screen.queryByRole('button', { name: /^Requeue / })).toBeNull();
  });

  it('403 on the list shows the access-denied state', async () => {
    setup({ handlers: { 'GET /system/events': () => fail(403, 'FORBIDDEN', 'no') } });
    expect(await screen.findByText(/You do not have permission to view or change this/)).toBeTruthy();
  });

  it('a person without a workflows permission sees access denied and no events request', async () => {
    const { stub } = setup({ me: { platformPermissions: ['platform.ui.defaults.manage'] } });
    expect(await screen.findByText("You don't have access to this page")).toBeTruthy();
    expect(stub.calls).not.toContain('GET /system/events');
    expect(screen.queryByRole('link', { name: 'Event outbox' })).toBeNull();
  });

  it('is in the navigation for a person who can read workflows', async () => {
    setup({ me: { platformPermissions: ['platform.workflows.read'] } });
    await page();
    expect(within(screen.getByRole('navigation', { name: /main|primary|navigation/i })).getByRole('link', { name: 'Event outbox' })).toBeTruthy();
  });
});
