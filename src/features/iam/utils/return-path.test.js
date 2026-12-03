import { describe, expect, it } from 'vitest';
import { safeReturnPath } from './return-path.js';

describe('safeReturnPath', () => {
  it('keeps same-origin app paths with query and hash', () => {
    expect(safeReturnPath('/workflows?state=failed#top')).toBe('/workflows?state=failed#top');
  });
  it.each(['https://evil.test/', '//evil.test', '/\\evil', '/a\nb', undefined, 42, '/auth/callback', '/auth/callback/x', '/login'])('falls back for %j', (value) => {
    expect(safeReturnPath(value)).toBe('/');
  });
});
