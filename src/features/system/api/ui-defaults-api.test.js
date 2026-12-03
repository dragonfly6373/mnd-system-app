import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend, ok } from '@common/testing/stub-backend.js';
import { deleteSystemDefault, fetchEffectiveConfiguration, saveSystemDefault } from './ui-defaults-api.js';

const view = { key: 'z', name: null, source: 'system', configuration: { a: 1 }, updatedAt: '2026-12-04T08:00:00Z' };
const make = (handlers) => {
  const stub = createStubBackend(handlers);
  return { stub, client: createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl }) };
};

describe('ui defaults api', () => {
  it('reads and writes a layout default on the zone routes, sending { configuration }', async () => {
    let body;
    const { stub, client } = make({
      'GET /system/ui/layouts/orders.list': ok(view),
      'PUT /system/ui/layouts/orders.list/default': async (request) => { body = await request.json(); return ok(view); },
      'DELETE /system/ui/layouts/orders.list/default': ok(null),
    });
    const target = { kind: 'layout', key: 'orders.list' };
    expect((await fetchEffectiveConfiguration(client, target)).source).toBe('system');
    await saveSystemDefault(client, target, { a: 1 });
    await deleteSystemDefault(client, target);
    expect(body).toEqual({ configuration: { a: 1 } });
    expect(stub.calls).toEqual(['GET /system/ui/layouts/orders.list', 'PUT /system/ui/layouts/orders.list/default', 'DELETE /system/ui/layouts/orders.list/default']);
  });

  it('a view sends its name as the query parameter, and only when it is set', async () => {
    const urls = [];
    const record = (request) => { urls.push(`${request.method} ${new URL(request.url).search}`); return ok(view); };
    const { client } = make({ 'GET /system/ui/views/orders': record, 'PUT /system/ui/views/orders/default': record });
    await fetchEffectiveConfiguration(client, { kind: 'view', key: 'orders', name: 'compact' });
    await fetchEffectiveConfiguration(client, { kind: 'view', key: 'orders', name: '' });
    await saveSystemDefault(client, { kind: 'view', key: 'orders', name: 'compact' }, {});
    expect(urls).toEqual(['GET ?name=compact', 'GET ', 'PUT ?name=compact']);
  });
});
