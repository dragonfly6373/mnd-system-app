// Cross-store publishable keys (contract: specs/backend-contract-inventory.md, store `PublishableKeyStaffController`).
//   GET    /stores/{storeId}/publishable-keys            list (never a token)
//   POST   /stores/{storeId}/publishable-keys            create; the `token` is in this answer ONLY (step-up)
//   PATCH  /stores/{storeId}/publishable-keys/{keyId}    link / unlink sales channels (step-up)
//   DELETE /stores/{storeId}/publishable-keys/{keyId}    revoke (step-up)
// Step-up: action STORE_SETTINGS_CHANGE, target = the store id. `headers` carries the proof (see useStepUp).
import { createQueryKeys } from '@common/query/query-keys.js';

export const publishableKeyKeys = createQueryKeys('security-publishable-keys');

const base = (storeId) => `/stores/${encodeURIComponent(storeId)}/publishable-keys`;

/** @returns {Promise<Array<{ id: string, redacted: string, title: string, createdBy: string, createdAt: string, lastUsedAt: string|null, revokedAt: string|null, salesChannelIds: string[] }>>} */
export async function listPublishableKeys(client, storeId, { signal } = {}) {
  const { data } = await client.get(base(storeId), { signal });
  return data;
}

/** @returns {Promise<{ id: string, token: string, redacted: string, title: string, createdBy: string, createdAt: string, salesChannelIds: string[] }>} */
export async function createPublishableKey(client, storeId, { title, salesChannelIds }, { headers } = {}) {
  const { data } = await client.post(base(storeId), { title, salesChannelIds }, { headers });
  return data;
}

export async function updatePublishableKeyChannels(client, storeId, keyId, { addSalesChannelIds, removeSalesChannelIds }, { headers } = {}) {
  const { data } = await client.patch(`${base(storeId)}/${encodeURIComponent(keyId)}`, { addSalesChannelIds, removeSalesChannelIds }, { headers });
  return data;
}

export async function revokePublishableKey(client, storeId, keyId, { headers } = {}) {
  const { data } = await client.delete(`${base(storeId)}/${encodeURIComponent(keyId)}`, { headers });
  return data;
}
