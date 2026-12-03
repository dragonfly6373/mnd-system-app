// GET /health: plain-text liveness of the backend ("ok"), public, no envelope (contract: inventory R6). It says the
// service process answers; it is not a readiness or database signal (`/health/readiness` is a separate route).
import { systemKeys } from './dashboard-api.js';

export const HEALTH_PATH = '/health';
export const healthKey = () => [...systemKeys.all, 'health'];

/** @returns {Promise<boolean>} true when the service answers `ok`; a failing status or a lost connection rejects. */
export async function fetchLiveness(client, { signal } = {}) {
  const { data } = await client.get(HEALTH_PATH, { text: true, signal });
  return data === 'ok';
}
