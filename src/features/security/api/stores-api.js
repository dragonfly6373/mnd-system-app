// Platform store lookup (contract: `input/STORE-ANSWER-2026-12-04-platform-store-lookup.md`, SR-08, store ADR-091).
//   GET /system/stores?q=&kind=&status=&page=&limit=   name-sorted offset paging; `meta { total, page, limit }`
// Item: { id, name, kind: 'standard'|'market_stall', status: 'active' } and nothing else. `q` at most 100 characters, limit 1-100.
// Permission platform.api_keys.manage (store ASSUMPTION ADR-091 D5); every store is `active` for now (ADR-091 D4).
import { createQueryKeys } from '@common/query/query-keys.js';

export const storeKeys = createQueryKeys('security-stores');
export const STORE_QUERY_MAX = 100;
export const STORE_PAGE_SIZE = 20;

/** @returns {Promise<{ items: Array<{ id: string, name: string, kind: string, status: string }>, meta: { total: number, page: number, limit: number } }>} */
export async function listStores(client, { q = '', page = 0, limit = STORE_PAGE_SIZE }, { signal } = {}) {
  const query = { page, limit };
  const text = q.trim().slice(0, STORE_QUERY_MAX);
  if (text) query.q = text;
  const { data, meta } = await client.get('/system/stores', { query, signal });
  return { items: data, meta: meta ?? { total: data.length, page, limit } };
}
