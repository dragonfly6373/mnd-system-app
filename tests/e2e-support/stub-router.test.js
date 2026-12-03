// @vitest-environment node
// The strict-stub rule of the Playwright fake backend: an unanswered "METHOD /path" is recorded as unexpected,
// which fails the spec through the fixture in e2e/support/backend.js.
import { describe, expect, it } from 'vitest';
import { createStubRouter } from '../../e2e/support/stub-router.js';

describe('createStubRouter', () => {
  it('returns the handler registered for the method and path', () => {
    const router = createStubRouter();
    router.set('GET /iam/me', { status: 200 });
    expect(router.match('get', '/iam/me')).toEqual({ status: 200 });
    expect(router.unexpected).toEqual([]);
    expect(router.calls).toEqual(['GET /iam/me']);
  });

  it('records an unanswered call with its method and path', () => {
    const router = createStubRouter();
    router.set('GET /system/workflows', { status: 200 });
    expect(router.match('POST', '/system/workflows')).toBeUndefined();
    expect(router.match('GET', '/system/other')).toBeUndefined();
    expect(router.unexpected).toEqual(['POST /system/workflows', 'GET /system/other']);
  });
});
