import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend, ok } from '@common/testing/stub-backend.js';
import { createPublishableKey, listPublishableKeys, revokePublishableKey, updatePublishableKeyChannels } from './publishable-keys-api.js';

describe('publishable keys api', () => {
  it('uses the store routes, encodes ids and carries the step-up header and bodies', async () => {
    const seen = [];
    const record = (request) => { seen.push({ key: `${request.method} ${new URL(request.url).pathname}`, proof: request.headers.get('X-Step-Up-Token') }); return request.clone().text().then((body) => { seen.at(-1).body = body ? JSON.parse(body) : null; return ok({}); }); };
    const stub = createStubBackend({
      'GET /stores/s%2F1/publishable-keys': record,
      'POST /stores/s1/publishable-keys': record,
      'PATCH /stores/s1/publishable-keys/k1': record,
      'DELETE /stores/s1/publishable-keys/k1': record,
    });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    await listPublishableKeys(client, 's/1');
    await createPublishableKey(client, 's1', { title: 'T', salesChannelIds: ['c1'] }, { headers: { 'X-Step-Up-Token': 'P' } });
    await updatePublishableKeyChannels(client, 's1', 'k1', { addSalesChannelIds: ['c2'], removeSalesChannelIds: [] }, { headers: { 'X-Step-Up-Token': 'P' } });
    await revokePublishableKey(client, 's1', 'k1', { headers: { 'X-Step-Up-Token': 'P' } });
    expect(seen.map((s) => [s.key, s.proof, s.body])).toEqual([
      ['GET /api/stores/s%2F1/publishable-keys', null, null],
      ['POST /api/stores/s1/publishable-keys', 'P', { title: 'T', salesChannelIds: ['c1'] }],
      ['PATCH /api/stores/s1/publishable-keys/k1', 'P', { addSalesChannelIds: ['c2'], removeSalesChannelIds: [] }],
      ['DELETE /api/stores/s1/publishable-keys/k1', 'P', null],
    ]);
  });
});
