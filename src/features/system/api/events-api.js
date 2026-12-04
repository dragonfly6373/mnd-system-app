// Event outbox operator routes (contract: `input/STORE-ANSWER-2026-12-04-event-outbox-operator-routes.md`, store ADR-090,
// `EventOperationsController`).
//   GET  /system/events?state=&type=&page=&limit=   newest first; items carry no payload; `meta { total, page, limit }`
//   POST /system/events/{id}/requeue                204; 404 unknown id; 409 DOMAIN_CONFLICT "eventNotDead:" = already handled
// Permissions: list = platform.workflows.read or operate; requeue = platform.workflows.operate. No step-up (store ASSUMPTION).
import { createQueryKeys } from '@common/query/query-keys.js';

export const eventKeys = createQueryKeys('system-events');

/**
 * @param {{ state?: string, type?: string, page: number, limit: number }} params  empty `state`/`type` are left out
 * @returns {Promise<{ items: Array<{ id: string, eventType: string, payloadVersion: number, aggregateType: string, aggregateId: string,
 *   state: 'pending'|'processed'|'dead', attempts: number, nextAttemptAt: string|null, lastError: string|null, createdAt: string,
 *   processedAt: string|null }>, meta: { total: number, page: number, limit: number } }>}
 */
export async function listEvents(client, { state = '', type = '', page, limit }, { signal } = {}) {
  const query = { page, limit };
  if (state) query.state = state;
  if (type) query.type = type;
  const { data, meta } = await client.get('/system/events', { query, signal });
  return { items: data, meta: meta ?? { total: data.length, page, limit } };
}

/** Moves a dead event back to pending (attempts reset). Resolves with nothing (204). */
export async function requeueEvent(client, id) {
  await client.post(`/system/events/${encodeURIComponent(id)}/requeue`);
}
