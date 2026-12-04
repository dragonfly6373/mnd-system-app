// GET /iam/me (or /system/iam/me after the cutover, user decision 2026-12-04 (D4)): the caller's identity summary and effective permissions (contract: specs/backend-contract-inventory.md R1).
// It is a hint for rendering only. The backend checks every request, so a permission change applies there at once,
// and the app refetches this after any 403 (see `invalidateIdentityOnForbidden`) and with each new session.
import { iamRoutesLive } from '@common/config/env.js';
import { currentIdentityKey } from './identity-keys.js';

/**
 * The identity path, the ONE place it is decided (D4). With the cutover switch on, `/system/iam/me` (the gateway rule
 * `/api/system/iam/**` reaches mnd-iam-api, which serves the same body as `/iam/me`); off, `/iam/me` on store-api
 * (dev without IAM). mnd-admin-webapp keeps `/iam/me` (store-issued tokens); this is not shared with it.
 * @param {boolean} live `iamRoutesLive()`
 */
export const identityPathFor = (live) => (live ? '/system/iam/me' : '/iam/me');

export const CURRENT_IDENTITY_PATH = identityPathFor(iamRoutesLive());

/**
 * @returns {Promise<{
 *   authIdentityId: string, userId: string|null, email: string|null, phoneVerified: boolean, mfaEnabled: boolean,
 *   platformPermissions: string[], stores: { storeId: string, permissions: string[] }[]
 * }>}
 *   `platformPermissions` is empty without an enabled MFA factor (ADR-036 D6). `stores` is not used by this app
 *   (platform scope only, RULES.md §1).
 */
export async function fetchCurrentIdentity(client, { signal } = {}) {
  const { data } = await client.get(CURRENT_IDENTITY_PATH, { signal });
  return data;
}

/** Platform grants that route guards evaluate. This app has no store grants. */
export function toGrants(me) {
  return { known: true, platform: new Set(me?.platformPermissions ?? []) };
}

/**
 * HTTP client `onForbidden` handler: a 403 may mean the caller's grants changed since /iam/me was read, so the
 * identity is refetched. A step-up challenge is not a permission change, and a 403 from /iam/me itself is not
 * retried (it would loop).
 * @param {import('@tanstack/react-query').QueryClient} queryClient
 */
export function invalidateIdentityOnForbidden(queryClient) {
  return (error, { path } = {}) => {
    if (error?.isStepUpRequired || path === CURRENT_IDENTITY_PATH) return;
    queryClient.invalidateQueries({ queryKey: currentIdentityKey() });
  };
}
