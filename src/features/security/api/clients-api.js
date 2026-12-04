// Machine and Mini App client provisioning (SYS-022; contract: mnd-iam-api `MachineClientAdministrationController`).
// Browser paths are `/api/system/iam/...` once the gateway routes them to IAM (the cutover, behind iamRoutesLive()).
//   POST /system/iam/clients/service          { clientId, scopes[] }  -> 201 { clientId, clientSecret }  (the secret, ONCE)
//   POST /system/iam/clients/mini-app         { clientId }            -> 201 { clientId }                  (public client, no secret)
//   POST /system/iam/clients/{clientId}/secret                        -> 200 { clientId, clientSecret }  (rotation, ONCE)
// Every call needs permission `platform.iam.clients.manage` and a step-up proof (action PLATFORM_ROLE_CHANGE, target
// `client:<clientId>`) in `X-Step-Up-Token`; `headers` carries it (see useStepUp). IAM has NO list route for clients.
const BASE = '/system/iam/clients';

/** The step-up target IAM binds the proof to (MachineClientAdministrationContract.stepUpTarget). */
export const clientStepUpTarget = (clientId) => `client:${clientId}`;

/** @returns {Promise<{ clientId: string, clientSecret: string }>} the secret is in this answer only */
export async function registerServiceClient(client, { clientId, scopes }, { headers } = {}) {
  const { data } = await client.post(`${BASE}/service`, { clientId, scopes }, { headers });
  return data;
}

/** @returns {Promise<{ clientId: string }>} */
export async function registerMiniAppClient(client, { clientId }, { headers } = {}) {
  const { data } = await client.post(`${BASE}/mini-app`, { clientId }, { headers });
  return data;
}

/** @returns {Promise<{ clientId: string, clientSecret: string }>} the new secret is in this answer only */
export async function rotateClientSecret(client, clientId, { headers } = {}) {
  const { data } = await client.post(`${BASE}/${encodeURIComponent(clientId)}/secret`, undefined, { headers });
  return data;
}
