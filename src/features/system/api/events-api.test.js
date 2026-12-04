import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend, fail, paged } from '@common/testing/stub-backend.js';
import { listEvents, requeueEvent } from './events-api.js';

describe('events api', () => {
  it('lists with the paging and only the filters that are set, and returns items with meta', async () => {
    const urls = [];
    const stub = createStubBackend({ 'GET /system/events': (request) => { urls.push(new URL(request.url).search); return paged([{ id: 'e1' }], 41, 1, 20); } });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    const result = await listEvents(client, { state: '', type: '', page: 0, limit: 20 });
    await listEvents(client, { state: 'dead', type: 'order.placed', page: 1, limit: 50 });
    expect(urls).toEqual(['?page=0&limit=20', '?page=1&limit=50&state=dead&type=order.placed']);
    expect(result).toEqual({ items: [{ id: 'e1' }], meta: { total: 41, page: 1, limit: 20, cursor: null } });
  });

  it('requeues by id (encoded) and accepts the empty 204 answer', async () => {
    const stub = createStubBackend({ 'POST /system/events/e%2F1/requeue': new Response(null, { status: 204 }) });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    await expect(requeueEvent(client, 'e/1')).resolves.toBeUndefined();
    expect(stub.calls).toEqual(['POST /system/events/e%2F1/requeue']);
  });

  it('rejects 409 with kind conflict and keeps the code', async () => {
    const stub = createStubBackend({ 'POST /system/events/e1/requeue': fail(409, 'DOMAIN_CONFLICT', 'eventNotDead: e1') });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    await expect(requeueEvent(client, 'e1')).rejects.toMatchObject({ kind: 'conflict', status: 409, errors: [{ code: 'DOMAIN_CONFLICT' }] });
  });
});
