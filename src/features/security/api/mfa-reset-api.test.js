import { describe, expect, it } from 'vitest';
import { createHttpClient } from '@common/api/http-client.js';
import { createStubBackend } from '@common/testing/stub-backend.js';
import { mfaResetStepUpTarget, resetMfa } from './mfa-reset-api.js';
import { resetProblem, validateIdentityId } from '../utils/mfa-reset.js';

describe('MFA reset api and rules', () => {
  it('posts to the identity route (encoded) with the proof and accepts 204', async () => {
    const seen = [];
    const stub = createStubBackend({ 'POST /system/iam/identities/a%2Fb/mfa-reset': (request) => { seen.push(request.headers.get('X-Step-Up-Token')); return new Response(null, { status: 204 }); } });
    const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl });
    await expect(resetMfa(client, 'a/b', { headers: { 'X-Step-Up-Token': 'P' } })).resolves.toBeUndefined();
    expect(seen).toEqual(['P']);
    expect(mfaResetStepUpTarget('i-9')).toBe('mfa-reset:i-9');
  });

  it('validates the id and explains refusals', () => {
    expect(validateIdentityId('i-9')).toBeNull();
    for (const bad of ['', ' ', 'a b', 'a/b', 'x'.repeat(256)]) expect(validateIdentityId(bad), bad).toEqual(expect.any(String));
    expect(resetProblem({ kind: 'conflict' })).toMatch(/own identity/);
    expect(resetProblem({ kind: 'server' })).toBeNull();
  });
});
