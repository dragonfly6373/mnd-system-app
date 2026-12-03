import { describe, expect, it } from 'vitest';
import { Access, evaluateAccess, needsPlatformGrant, UNKNOWN_GRANTS } from './access.js';

const grants = (...codes) => ({ known: true, platform: new Set(codes) });

describe('Access rules', () => {
  it('public and session rules are always allowed (the guard checks the session itself)', () => {
    expect(evaluateAccess(Access.PUBLIC, grants())).toBe('allowed');
    expect(evaluateAccess(Access.SESSION, grants())).toBe('allowed');
    expect(evaluateAccess(Access.SESSION, UNKNOWN_GRANTS)).toBe('allowed');
  });

  it('a platform rule passes with any one of its codes and fails without', () => {
    const rule = Access.platform('platform.a.read', 'platform.a.manage');
    expect(evaluateAccess(rule, grants('platform.a.manage'))).toBe('allowed');
    expect(evaluateAccess(rule, grants('platform.b.read'))).toBe('denied');
    expect(evaluateAccess(rule, grants())).toBe('denied');
  });

  it('unknown grants (identity loading or failed) are unverified, never allowed', () => {
    expect(evaluateAccess(Access.platform('platform.a.read'), UNKNOWN_GRANTS)).toBe('unverified');
  });

  it('any and all compose, and unverified does not hide a denial in all', () => {
    const a = Access.platform('platform.a.read');
    const b = Access.platform('platform.b.read');
    expect(evaluateAccess(Access.any(a, b), grants('platform.b.read'))).toBe('allowed');
    expect(evaluateAccess(Access.any(a, b), grants())).toBe('denied');
    expect(evaluateAccess(Access.all(a, b), grants('platform.a.read'))).toBe('denied');
    expect(evaluateAccess(Access.all(a, b), grants('platform.a.read', 'platform.b.read'))).toBe('allowed');
    expect(evaluateAccess(Access.all(a, b), UNKNOWN_GRANTS)).toBe('unverified');
    expect(evaluateAccess(Access.all(Access.SESSION, a), grants())).toBe('denied');
  });

  it('an unknown rule kind fails closed', () => {
    expect(evaluateAccess({ kind: 'store', anyOf: ['x'] }, grants('x'))).toBe('denied');
  });

  it('rejects a rule that is not a platform code (role names and typos of the prefix)', () => {
    expect(() => Access.platform()).toThrow(TypeError);
    expect(() => Access.platform('SUPER_ADMIN')).toThrow(TypeError);
    expect(() => Access.platform('platform.a.read', 'order.read')).toThrow(TypeError);
  });

  it('knows which rules an empty grant list cannot pass', () => {
    const p = Access.platform('platform.a.read');
    expect(needsPlatformGrant(p)).toBe(true);
    expect(needsPlatformGrant(Access.SESSION)).toBe(false);
    expect(needsPlatformGrant(Access.any(p, Access.SESSION))).toBe(false);
    expect(needsPlatformGrant(Access.all(p, Access.SESSION))).toBe(true);
  });
});
