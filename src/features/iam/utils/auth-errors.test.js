import { describe, expect, it } from 'vitest';
import { describeAuthFailure } from './auth-errors.js';

describe('describeAuthFailure', () => {
  it('says in words that a failed renewal ended the session (D1)', () => {
    expect(describeAuthFailure({ step: 'renew', error: new Error('invalid_grant') })).toEqual({
      message: 'Your session could not be renewed, so you were signed out. Sign in again to continue.',
      requestId: null,
    });
  });
  it('returns null without a failure', () => {
    expect(describeAuthFailure(null)).toBeNull();
  });
});
