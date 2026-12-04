import { describe, expect, it } from 'vitest';
import { parseChannelChange, parseChannelIds, validateStoreId, validateTitle } from './publishable-keys.js';

describe('publishable key input rules', () => {
  it('store id and title', () => {
    expect(validateStoreId('')).toMatch(/Enter the store ID/);
    expect(validateStoreId('a b')).toMatch(/no spaces/);
    expect(validateStoreId('a/b')).toMatch(/no spaces/);
    expect(validateStoreId(' store-1 ')).toBeNull();
    expect(validateTitle(' ')).toMatch(/Enter a title/);
    expect(validateTitle('x'.repeat(256))).toMatch(/at most 255/);
    expect(validateTitle('Storefront')).toBeNull();
  });
  it('channel ids: split, de-duplicate, at most 20', () => {
    expect(parseChannelIds('a, b\nc  a')).toEqual({ ids: ['a', 'b', 'c'] });
    expect(parseChannelIds('')).toEqual({ ids: [] });
    expect(parseChannelIds(Array.from({ length: 21 }, (_, i) => `c${i}`).join(' ')).error).toMatch(/At most 20/);
  });
  it('a change needs one id and no id on both sides', () => {
    expect(parseChannelChange('', '').error).toMatch(/at least one/);
    expect(parseChannelChange('a', 'a, b').error).toMatch(/added and removed.*a/);
    expect(parseChannelChange('a', 'b')).toEqual({ add: ['a'], remove: ['b'] });
  });
});
