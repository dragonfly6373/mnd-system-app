import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, ok } from '@common/testing/stub-backend.js';
import { PLATFORM_PERMISSIONS } from '@common/testing/platform-permissions.js';
import { renderApp } from '../testing/render-app.jsx';

const LAYOUT = 'GET /system/ui/layouts/orders.list';
const LAYOUT_LIST = 'GET /system/ui/layouts/defaults';
const VIEW_LIST = 'GET /system/ui/views/defaults';
const SAVE = 'PUT /system/ui/layouts/orders.list/default';
const REMOVE = 'DELETE /system/ui/layouts/orders.list/default';
const view = (over = {}) => ({ key: 'orders.list', name: null, source: 'system', configuration: { columns: ['id'] }, updatedAt: '2026-12-04T08:00:00Z', ...over });

async function open(handlers = {}) {
  const rendered = renderApp({ path: '/ui-defaults', handlers: { [LAYOUT_LIST]: ok([]), [VIEW_LIST]: ok([]), ...handlers } });
  await screen.findByRole('heading', { level: 1, name: 'UI defaults' });
  return rendered;
}
async function load(key = 'orders.list') {
  fireEvent.change(await screen.findByLabelText(/^Zone/), { target: { value: key } });
  fireEvent.click(screen.getByRole('button', { name: 'Load' }));
}
const editor = () => screen.findByLabelText('Configuration (JSON object)');

describe('UI defaults screen (SYS-016)', () => {
  afterEach(cleanup);

  it('loads a typed zone, shows the source and the JSON, and is accessible', async () => {
    const { stub, container } = await open({ [LAYOUT]: ok(view()) });
    await load();
    expect((await editor()).value).toContain('"columns"');
    expect(screen.getByText('System default')).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me', LAYOUT_LIST, LAYOUT]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('refuses an invalid name without a request', async () => {
    const { stub } = await open();
    await load('bad name');
    expect(await screen.findByText(/must be 1 to 100 letters/)).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me', LAYOUT_LIST]);
  });

  it('saves only after the confirmation, sends { configuration }, and claims success only after the server answers', async () => {
    let body;
    const { stub } = await open({ [LAYOUT]: ok(view({ source: 'none', configuration: null, updatedAt: null })), [SAVE]: async (request) => { body = await request.json(); return ok(view()); } });
    await load();
    fireEvent.change(await editor(), { target: { value: '{"columns":["id","total"]}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save as system default' }));
    const dialog = await screen.findByRole('dialog');
    expect(stub.calls).not.toContain(SAVE);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save as system default' }));
    expect(await screen.findByText('System default saved')).toBeTruthy();
    expect(body).toEqual({ configuration: { columns: ['id', 'total'] } });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('invalid JSON is a field error and nothing is sent', async () => {
    const { stub } = await open({ [LAYOUT]: ok(view()) });
    await load();
    fireEvent.change(await editor(), { target: { value: '{oops' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save as system default' }));
    expect(await screen.findByText('The configuration is not valid JSON.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stub.calls).not.toContain(SAVE);
  });

  it('a 403 on save closes the dialog and says so; the text stays editable', async () => {
    await open({ [LAYOUT]: ok(view()), [SAVE]: fail(403, 'FORBIDDEN', 'no') });
    await load();
    const field = await editor();
    fireEvent.click(screen.getByRole('button', { name: 'Save as system default' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Save as system default' }));
    expect(await screen.findByText('Access denied.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(field.value).toContain('columns');
    expect(screen.queryByText('System default saved')).toBeNull();
  });

  it('a 413 shows the backend message, not a success', async () => {
    await open({ [LAYOUT]: ok(view()), [SAVE]: fail(413, 'PAYLOAD_TOO_LARGE', 'configuration: is larger than 64 KB') });
    await load();
    await editor();
    fireEvent.click(screen.getByRole('button', { name: 'Save as system default' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Save as system default' }));
    expect(await screen.findByText(/is larger than 64 KB/)).toBeTruthy();
  });

  it('removes the default after a confirmation that names the consequence', async () => {
    const { stub } = await open({ [LAYOUT]: ok(view()), [REMOVE]: ok(null) });
    await load();
    await editor();
    fireEvent.click(screen.getByRole('button', { name: 'Remove system default' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Their own saved configurations are not touched/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove system default' }));
    expect(await screen.findByText('System default removed')).toBeTruthy();
    expect(stub.calls).toContain(REMOVE);
  });

  it('warns when the server returned the person\'s own configuration instead of the default', async () => {
    await open({ [LAYOUT]: ok(view({ source: 'user' })) });
    await load();
    expect(await screen.findByText(/not the system default/)).toBeTruthy();
  });

  it('a view takes an optional name and sends it as the query', async () => {
    const seen = [];
    await open({ 'GET /system/ui/views/orders': (request) => { seen.push(new URL(request.url).search); return ok(view({ key: 'orders' })); } });
    fireEvent.click(await screen.findByLabelText(/^View/));
    fireEvent.change(screen.getByLabelText(/^Entity/), { target: { value: 'orders' } });
    fireEvent.change(screen.getByLabelText('View name'), { target: { value: 'compact' } });
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    await waitFor(() => expect(seen).toEqual(['?name=compact']));
  });

  it('a person without the permission sees the denial and no UI call', async () => {
    const { stub } = renderApp({ path: '/ui-defaults', me: { platformPermissions: PLATFORM_PERMISSIONS.filter((c) => c !== 'platform.ui.defaults.manage') } });
    expect(await screen.findByRole('heading', { level: 2, name: "You don't have access to this page" })).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me']);
  });

  describe('existing defaults (SR-07)', () => {
    it('lists the zones with a default and updatedAt, and opens one without typing', async () => {
      const { stub, container } = await open({
        [LAYOUT_LIST]: ok([{ zone: 'orders.list', updatedAt: '2026-12-03T09:00:00Z' }, { zone: 'products.list', updatedAt: '2026-12-02T09:00:00Z' }]),
        [LAYOUT]: ok(view()),
      });
      const table = await screen.findByRole('table', { name: 'System defaults by zone' });
      expect(await within(table).findByText('products.list')).toBeTruthy();
      expect(within(table).getAllByRole('row')).toHaveLength(3);
      expect(await axeViolations(container)).toEqual([]);
      fireEvent.click(within(table).getByRole('button', { name: 'Open orders.list' }));
      expect((await editor()).value).toContain('"columns"');
      expect(screen.getByLabelText(/^Zone/).value).toBe('orders.list');
      expect(stub.calls).toEqual(['GET /iam/me', LAYOUT_LIST, LAYOUT]);
    });

    it('lists views by entity and name and opens one with its name as the query', async () => {
      const seen = [];
      await open({
        [VIEW_LIST]: ok([{ entity: 'orders', name: 'default', updatedAt: '2026-12-03T09:00:00Z' }, { entity: 'orders', name: 'compact', updatedAt: '2026-12-03T10:00:00Z' }]),
        'GET /system/ui/views/orders': (request) => { seen.push(new URL(request.url).search); return ok(view({ key: 'orders', name: 'compact' })); },
      });
      fireEvent.click(await screen.findByLabelText(/^View/));
      const table = await screen.findByRole('table', { name: 'System defaults by entity and view name' });
      expect(within(table).getAllByRole('row')).toHaveLength(3);
      fireEvent.click(within(table).getByRole('button', { name: 'Open orders compact' }));
      await waitFor(() => expect(seen).toEqual(['?name=compact']));
      expect(screen.getByLabelText('View name').value).toBe('compact');
    });

    it('says so when there are none, and shows a failed list with a retry that leaves typing available', async () => {
      let calls = 0;
      await open({ [LAYOUT_LIST]: () => { calls += 1; return calls === 1 ? fail(429, 'RATE_LIMITED', 'slow down') : ok([]); } });
      expect(await screen.findByText(/Too many requests/)).toBeTruthy();
      expect(screen.getByLabelText(/^Zone/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByText('No zone has a system default yet.')).toBeTruthy();
    });

    it('refuses "defaults" as a zone or entity name without a request, but allows it as a view name', async () => {
      const { stub } = await open();
      await load('defaults');
      expect(await screen.findByText(/"defaults" is reserved by the platform and cannot be used as a zone name/)).toBeTruthy();
      expect(stub.calls).toEqual(['GET /iam/me', LAYOUT_LIST]);
      fireEvent.click(screen.getByLabelText(/^View/));
      fireEvent.change(screen.getByLabelText(/^Entity/), { target: { value: 'orders' } });
      fireEvent.change(screen.getByLabelText('View name'), { target: { value: 'defaults' } });
      stub.on('GET /system/ui/views/orders', ok(view({ key: 'orders' })));
      fireEvent.click(screen.getByRole('button', { name: 'Load' }));
      await waitFor(() => expect(stub.calls).toContain('GET /system/ui/views/orders'));
    });

    it('refreshes the list after a save', async () => {
      let listCalls = 0;
      await open({
        [LAYOUT_LIST]: () => { listCalls += 1; return ok(listCalls === 1 ? [] : [{ zone: 'orders.list', updatedAt: '2026-12-04T10:00:00Z' }]); },
        [LAYOUT]: ok(view({ source: 'none', configuration: null, updatedAt: null })),
        [SAVE]: ok(view()),
      });
      await load();
      fireEvent.change(await editor(), { target: { value: '{"columns":["id"]}' } });
      fireEvent.click(await screen.findByRole('button', { name: 'Save as system default' }));
      fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Save as system default' }));
      expect(await screen.findByRole('button', { name: 'Open orders.list' })).toBeTruthy();
      expect(listCalls).toBe(2);
    });
  });
});
