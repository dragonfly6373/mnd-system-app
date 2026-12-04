import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend, paged } from '@common/testing/stub-backend.js';
import { listStores } from './stores-api.js';

describe('stores api', () => {
  it('sends trimmed q (capped at 100), page and limit, and leaves an empty q out', async () => {
    const urls = [];
    const stub = createStubBackend({ 'GET /system/stores': (request) => { urls.push(new URL(request.url).search); return paged([{ id: 's1', name: 'Cafe', kind: 'standard', status: 'active' }], 41, 1, 20); } });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    const result = await listStores(client, { q: '  cafe  ', page: 1 });
    await listStores(client, { q: '   ', page: 0 });
    await listStores(client, { q: 'x'.repeat(150), page: 0 });
    expect(urls).toEqual(['?page=1&limit=20&q=cafe', '?page=0&limit=20', `?page=0&limit=20&q=${'x'.repeat(100)}`]);
    expect(result.items).toHaveLength(1);
    expect(result.meta).toMatchObject({ total: 41, page: 1, limit: 20 });
  });
});
