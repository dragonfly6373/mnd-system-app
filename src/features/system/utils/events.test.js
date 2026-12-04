import { describe, expect, it } from 'vitest';
import { EVENT_FILTER_DEFAULTS, requeueOutcome, toListParams, validateType } from './events.js';

describe('event list parameters', () => {
  it('uses the defaults for an empty URL', () => {
    expect(toListParams(EVENT_FILTER_DEFAULTS)).toEqual({ state: '', type: '', page: 0, limit: 20 });
  });
  it('keeps valid values and trims the type', () => {
    expect(toListParams({ state: 'dead', type: '  order.placed ', page: '3', limit: '50' })).toEqual({ state: 'dead', type: 'order.placed', page: 3, limit: 50 });
  });
  it('never sends what the backend would reject (400): unknown state, bad paging, long type', () => {
    expect(toListParams({ state: 'DEAD', type: 'x'.repeat(100), page: '-1', limit: '500' })).toEqual({ state: '', type: 'x'.repeat(80), page: 0, limit: 20 });
    expect(toListParams({ state: 'nope', type: '', page: '10001', limit: '0' })).toMatchObject({ state: '', page: 0, limit: 20 });
    expect(toListParams({ state: '', type: '', page: '1.5', limit: 'abc' })).toMatchObject({ page: 0, limit: 20 });
  });
  it('validates the type length', () => {
    expect(validateType('a'.repeat(80))).toBeNull();
    expect(validateType('a'.repeat(81))).toMatch(/at most 80/);
  });
});

describe('requeue outcome', () => {
  it('branches on the error kind', () => {
    expect(requeueOutcome(null)).toBe('requeued');
    expect(requeueOutcome({ kind: 'conflict' })).toBe('already-handled');
    expect(requeueOutcome({ kind: 'not-found' })).toBe('not-found');
    expect(requeueOutcome({ kind: 'forbidden' })).toBe('forbidden');
    expect(requeueOutcome({ kind: 'server' })).toBe('failed');
  });
});
