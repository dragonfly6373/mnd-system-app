import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend, meResponse, ok } from '@common/testing/stub-backend.js';
import { CURRENT_IDENTITY_PATH, fetchCurrentIdentity, identityPathFor, invalidateIdentityOnForbidden, toGrants } from './current-identity-api.js';
import { currentIdentityKey } from './identity-keys.js';

describe('current identity', () => {
  it('reads GET /iam/me through the shared client', async () => {
    const stub = createStubBackend({ 'GET /iam/me': ok(meResponse()) });
    const me = await fetchCurrentIdentity(createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl }));
    expect(me.email).toBe('staff@example.test');
    expect(stub.calls).toEqual(['GET /iam/me']);
    expect(stub.unexpected).toEqual([]);
  });

  it('the path follows the cutover switch: /system/iam/me when on, /iam/me when off', () => {
    expect(identityPathFor(true)).toBe('/system/iam/me');
    expect(identityPathFor(false)).toBe('/iam/me');
    expect(CURRENT_IDENTITY_PATH).toBe('/iam/me'); // the switch is off in tests
  });

  it('with the switch on the client sends GET /system/iam/me and reads the same shape', async () => {
    const stub = createStubBackend({ 'GET /system/iam/me': ok(meResponse({ mfaEnabled: true })) });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    const me = await client.get(identityPathFor(true)).then((r) => r.data);
    expect(Object.keys(me)).toEqual(expect.arrayContaining(['authIdentityId', 'userId', 'email', 'phoneVerified', 'mfaEnabled', 'platformPermissions', 'stores']));
    expect(stub.calls).toEqual(['GET /system/iam/me']);
    expect(stub.unexpected).toEqual([]);
  });

  it('maps the platform codes to a grant set; an identity without MFA has none', () => {
    expect(toGrants(meResponse({ platformPermissions: ['platform.search.read'] })).platform.has('platform.search.read')).toBe(true);
    expect(toGrants(meResponse({ mfaEnabled: false })).platform.size).toBe(0);
    expect(toGrants(null)).toEqual({ known: true, platform: new Set() });
  });

  it('refetches the identity after a 403, but not for a step-up challenge or for /iam/me itself', () => {
    const queryClient = { invalidateQueries: vi.fn() };
    const handler = invalidateIdentityOnForbidden(queryClient);
    handler({ isStepUpRequired: true }, { path: '/system/x' });
    handler({}, { path: CURRENT_IDENTITY_PATH });
    expect(queryClient.invalidateQueries).not.toHaveBeenCalled();
    handler({}, { path: '/system/x' });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({ queryKey: currentIdentityKey() });
  });
});
