// Administrative MFA reset (SYS-021; contract: mnd-iam-api `MfaResetController`, `MfaResetContract`).
//   POST /system/iam/identities/{identityId}/mfa-reset   -> 204, no body
// Needs permission `platform.iam.mfa.reset` and a step-up proof (action PLATFORM_ROLE_CHANGE, target
// `mfa-reset:<identityId>`) in `X-Step-Up-Token`; `headers` carries it (see useStepUp). 409: the target is the actor
// (use self-service) or has no enabled factor (the proof is then NOT consumed). The reset removes the factor and the
// recovery codes and ends every session of the person.
export const mfaResetStepUpTarget = (identityId) => `mfa-reset:${identityId}`;

export async function resetMfa(client, identityId, { headers } = {}) {
  await client.post(`/system/iam/identities/${encodeURIComponent(identityId)}/mfa-reset`, undefined, { headers });
}
