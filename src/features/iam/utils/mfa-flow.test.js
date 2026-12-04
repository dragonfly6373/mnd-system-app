import { describe, expect, it } from 'vitest';
import { ApiRequestError, ErrorKind, kindForStatus } from '@common/api/api-error.js';
import { classifyMfaError, groupSecret, isValidTotpCode, recoveryCodesText, safeOtpauthUri } from './mfa-flow.js';

const http = (status, errors = [], requestId = null) => new ApiRequestError({ kind: kindForStatus(status), status, errors, requestId });

describe('MFA setup helpers (SYS-045)', () => {
  it('accepts exactly six digits', () => {
    expect(['123456', '000000'].every(isValidTotpCode)).toBe(true);
    expect(['', '12345', '1234567', '12345a', ' 12345', null, undefined].some(isValidTotpCode)).toBe(false);
  });

  it('groups the setup key in fours and ignores spaces', () => {
    expect(groupSecret('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');
    expect(groupSecret('ABCDEFGHI')).toBe('ABCD EFGH I');
    expect(groupSecret('AB CD')).toBe('ABCD');
    expect(groupSecret(undefined)).toBe('');
  });

  it('only an otpauth totp URI is a link', () => {
    expect(safeOtpauthUri('otpauth://totp/i1?secret=S')).toBe('otpauth://totp/i1?secret=S');
    for (const bad of ['javascript:alert(1)', 'https://x.test', 'otpauth://hotp/x', '', null, 5]) expect(safeOtpauthUri(bad)).toBeNull();
  });

  it('writes one recovery code per line', () => {
    expect(recoveryCodesText(['a-1', 'b-2'])).toBe('Recovery codes (each works once)\n\na-1\nb-2\n');
  });

  describe('classifyMfaError', () => {
    it('maps by HTTP status, not by message', () => {
      expect(classifyMfaError(new ApiRequestError({ kind: ErrorKind.NETWORK }), 'start')).toMatchObject({ kind: 'network', retry: true });
      expect(classifyMfaError(http(409), 'start').kind).toBe('already-enabled');
      expect(classifyMfaError(http(409), 'confirm').kind).toBe('already-enabled');
      expect(classifyMfaError(http(410), 'confirm')).toMatchObject({ kind: 'expired', retry: false });
      expect(classifyMfaError(http(429), 'confirm')).toMatchObject({ kind: 'locked', retry: false });
      expect(classifyMfaError(http(404), 'start').kind).toBe('not-available');
      expect(classifyMfaError(http(500), 'start').kind).toBe('server');
      expect(classifyMfaError(http(418), 'start').kind).toBe('other');
      expect(classifyMfaError(http(401, [{ message: 'anything at all' }]), 'confirm').kind).toBe('wrong-code');
    });

    it('a 401 or 400 means a wrong code when confirming, no factor when rotating, a refused session when starting', () => {
      expect(classifyMfaError(http(401), 'confirm').kind).toBe('wrong-code');
      expect(classifyMfaError(http(400), 'confirm').kind).toBe('wrong-code');
      expect(classifyMfaError(http(401), 'rotate').kind).toBe('no-factor');
      expect(classifyMfaError(http(401), 'start').kind).toBe('not-accepted');
    });

    it('uses the attempts left only when the API gives a whole number', () => {
      expect(classifyMfaError(http(401, [{ attemptsRemaining: 3 }]), 'confirm').body).toBe('3 attempts are left before the setup is locked for 15 minutes.');
      expect(classifyMfaError(http(401, [{ remainingAttempts: 1 }]), 'confirm').body).toMatch(/^1 attempt is left/);
      expect(classifyMfaError(http(401, [{ attemptsRemaining: 0 }]), 'confirm').kind).toBe('locked');
      for (const bad of ['2', -1, 1.5, null]) expect(classifyMfaError(http(401, [{ attemptsRemaining: bad }]), 'confirm').body).not.toMatch(/left/);
    });

    it('carries the request reference', () => {
      expect(classifyMfaError(http(500, [], 'req-1'), 'start').requestId).toBe('req-1');
      expect(classifyMfaError(undefined, 'start').kind).toBe('other');
    });
  });
});
