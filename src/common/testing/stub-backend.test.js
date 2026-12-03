import { describe, expect, it } from 'vitest';
import { createHttpClient } from '../api/http-client.js';
import { PLATFORM_PERMISSIONS } from './platform-permissions.js';
import { createStubBackend, fail, meResponse, ok, paged } from './stub-backend.js';

const clientFor = (stub) => createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });

describe('createStubBackend', () => {
  it('answers a registered "METHOD /path" and records the call', async () => {
    const stub = createStubBackend({ 'GET /iam/me': ok(meResponse()) });
    const { data } = await clientFor(stub).get('/iam/me');
    expect(data.platformPermissions).toEqual(PLATFORM_PERMISSIONS);
    expect(stub.calls).toEqual(['GET /iam/me']);
    expect(stub.unexpected).toEqual([]);
  });

  it('fails an unanswered call (the client reports a network error; the stub names the method and path) and records it', async () => {
    const stub = createStubBackend({});
    await expect(clientFor(stub).get('/system/workflows')).rejects.toMatchObject({ kind: 'network' });
    await expect(stub.fetchImpl('/api/system/workflows')).rejects.toThrow('stub backend: no answer for GET /system/workflows');
    expect(stub.unexpected).toEqual(['GET /system/workflows', 'GET /system/workflows']);
  });

  it('matches by method: a GET stub does not answer a POST', async () => {
    const stub = createStubBackend({ 'GET /system/x': ok({}) });
    await expect(clientFor(stub).post('/system/x', {})).rejects.toMatchObject({ kind: 'network' });
    expect(stub.unexpected).toEqual(['POST /system/x']);
  });

  it('supports function handlers, paged lists and error envelopes', async () => {
    const stub = createStubBackend({
      'GET /system/list': paged([{ id: 1 }], 41, 2, 10),
      'POST /system/bad': () => fail(409, 'CONFLICT', 'no'),
    });
    const list = await clientFor(stub).get('/system/list');
    expect(list.meta).toMatchObject({ total: 41, page: 2, limit: 10 });
    await expect(clientFor(stub).post('/system/bad', {})).rejects.toMatchObject({ kind: 'conflict' });
  });

  it('gives an identity without MFA an empty platform grant list', () => {
    expect(meResponse({ mfaEnabled: false }).platformPermissions).toEqual([]);
  });
});
