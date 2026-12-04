import { describe, expect, it } from 'vitest';
import { MAX_CONFIGURATION_BYTES, parseConfiguration, validateKey, validateViewName } from './ui-defaults.js';

describe('ui defaults input rules', () => {
  it('accepts the names the backend accepts and explains the others', () => {
    expect(validateKey('orders.list:v2', 'zone')).toBeNull();
    expect(validateKey('', 'zone')).toBe('Enter the zone.');
    expect(validateKey('  ', 'entity')).toBe('Enter the entity.');
    for (const bad of ['-x', 'has space', 'a/b', 'x'.repeat(101)]) expect(validateKey(bad, 'zone'), bad).toMatch(/must be 1 to 100/);
    expect(validateKey('x'.repeat(100), 'zone')).toBeNull();
  });

  it('refuses the reserved name defaults for a zone or entity only', () => {
    expect(validateKey('defaults', 'zone', { reserved: true })).toMatch(/"defaults" is reserved/);
    expect(validateKey(' defaults ', 'entity', { reserved: true })).toMatch(/reserved/);
    expect(validateKey('Defaults', 'zone', { reserved: true })).toBeNull();
    expect(validateKey('defaults.list', 'zone', { reserved: true })).toBeNull();
    expect(validateKey('defaults', 'zone')).toBeNull();
    expect(validateViewName('defaults')).toBeNull();
  });

  it('a view name is optional', () => {
    expect(validateViewName('')).toBeNull();
    expect(validateViewName('compact')).toBeNull();
    expect(validateViewName('bad name')).toMatch(/view name/);
  });

  it('parses one JSON object and refuses everything else', () => {
    expect(parseConfiguration('{"a":1}')).toEqual({ value: { a: 1 } });
    for (const bad of ['', '{', '[]', '3', 'null', '"x"']) expect(parseConfiguration(bad), bad).toHaveProperty('error');
    const big = JSON.stringify({ blob: 'x'.repeat(MAX_CONFIGURATION_BYTES) });
    expect(parseConfiguration(big).error).toBe('The configuration is larger than 64 KB.');
  });
});
