import { describe, expect, it, vi } from 'vitest';
import { confirmMfaEnrollment, MfaPath, rotateRecoveryCodes, startMfaEnrollment } from './mfa-api.js';

const clientReturning = (data) => ({ post: vi.fn(async () => ({ data, meta: null })) });

describe('MFA setup API (SYS-045)', () => {
  it('keeps the three paths in one constant, under the API base', () => {
    expect(MfaPath).toEqual({
      enrollment: '/auth/mfa/enrollment',
      confirmation: '/auth/mfa/enrollment/confirmation',
      recoveryCodeRotation: '/auth/mfa/recovery-codes/rotation',
    });
  });

  it('starts an enrollment and keeps a 401 local to the request', async () => {
    const client = clientReturning({ factorId: 'f1', secret: 'S', otpauthUri: 'otpauth://totp/x', expiresAt: '2099-01-01T00:00:00Z', extra: 1 });
    expect(await startMfaEnrollment(client)).toEqual({ factorId: 'f1', secret: 'S', otpauthUri: 'otpauth://totp/x', expiresAt: '2099-01-01T00:00:00Z' });
    expect(client.post).toHaveBeenCalledWith('/auth/mfa/enrollment', undefined, { localUnauthorized: true, signal: undefined });
  });

  it('a missing expiry becomes null', async () => {
    expect((await startMfaEnrollment(clientReturning({ factorId: 'f', secret: 's', otpauthUri: 'u' }))).expiresAt).toBeNull();
  });

  it('confirms with exactly { factorId, code }', async () => {
    const client = clientReturning({ factorId: 'f1', codes: ['a', 'b'] });
    expect(await confirmMfaEnrollment(client, { factorId: 'f1', code: '123456' })).toEqual({ factorId: 'f1', codes: ['a', 'b'] });
    expect(client.post).toHaveBeenCalledWith('/auth/mfa/enrollment/confirmation', { factorId: 'f1', code: '123456' }, { localUnauthorized: true, signal: undefined });
  });

  it('rotates the recovery codes without a body', async () => {
    const client = clientReturning({ factorId: 'f1', codes: ['n'] });
    expect(await rotateRecoveryCodes(client)).toEqual({ factorId: 'f1', codes: ['n'] });
    expect(client.post).toHaveBeenCalledWith('/auth/mfa/recovery-codes/rotation', undefined, { localUnauthorized: true, signal: undefined });
  });
});
