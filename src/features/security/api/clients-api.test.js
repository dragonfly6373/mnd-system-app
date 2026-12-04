import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend, ok } from '@common/testing/stub-backend.js';
import { clientStepUpTarget, registerMiniAppClient, registerServiceClient, rotateClientSecret } from './clients-api.js';

describe('client provisioning api', () => {
  it('uses the IAM client routes, encodes the id and carries the step-up header and bodies', async () => {
    const seen = [];
    const record = async (request) => {
      const body = await request.clone().text();
      seen.push([`${request.method} ${new URL(request.url).pathname}`, request.headers.get('X-Step-Up-Token'), body ? JSON.parse(body) : null]);
      return ok({ clientId: 'c', clientSecret: 's' });
    };
    const stub = createStubBackend({
      'POST /system/iam/clients/service': record,
      'POST /system/iam/clients/mini-app': record,
      'POST /system/iam/clients/a%2Fb/secret': record,
    });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    const headers = { 'X-Step-Up-Token': 'P' };
    await registerServiceClient(client, { clientId: 'store-api', scopes: ['iam.step_up.consume'] }, { headers });
    await registerMiniAppClient(client, { clientId: 'mini-1' }, { headers });
    await rotateClientSecret(client, 'a/b', { headers });
    expect(seen).toEqual([
      ['POST /api/system/iam/clients/service', 'P', { clientId: 'store-api', scopes: ['iam.step_up.consume'] }],
      ['POST /api/system/iam/clients/mini-app', 'P', { clientId: 'mini-1' }],
      ['POST /api/system/iam/clients/a%2Fb/secret', 'P', null],
    ]);
    expect(stub.unexpected).toEqual([]);
  });

  it('binds the proof to client:<id>', () => {
    expect(clientStepUpTarget('store-api')).toBe('client:store-api');
  });
});
