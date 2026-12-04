// Operator MFA setup routes of mnd-iam-api (`MfaEnrollmentController`, user decision 2026-12-04 (I1)). They are reached
// as `/api/auth/mfa/**`: the gateway rewrites them to `/auth/mfa/**` (host-side rule, like `/api/auth/step-up/**`).
// They accept the operator's normal person access token; no MFA claim is needed. Nothing here keeps a secret or a code.
//
// Every call is sent with `localUnauthorized`: IAM answers a wrong or locked code with 401, which is the answer to the
// request, not a dead session. Without the option the client would renew the session and retry, spending a second attempt
// (five wrong codes lock the factor for 15 minutes).

/** The one place the paths live (under the API base). */
export const MfaPath = Object.freeze({
  enrollment: '/auth/mfa/enrollment',
  confirmation: '/auth/mfa/enrollment/confirmation',
  recoveryCodeRotation: '/auth/mfa/recovery-codes/rotation',
});

const LOCAL = Object.freeze({ localUnauthorized: true });

/**
 * POST /auth/mfa/enrollment: 201 with the secret and its otpauth URI. 409 when a factor is already enabled; a pending
 * factor is replaced by a new one.
 * @returns {Promise<{ factorId: string, secret: string, otpauthUri: string, expiresAt: string|null }>}
 */
export async function startMfaEnrollment(client, { signal } = {}) {
  const { data } = await client.post(MfaPath.enrollment, undefined, { ...LOCAL, signal });
  return {
    factorId: data.factorId,
    secret: data.secret,
    otpauthUri: data.otpauthUri,
    expiresAt: data.expiresAt ?? null,
  };
}

/**
 * POST /auth/mfa/enrollment/confirmation: enables the factor and returns the recovery codes, once.
 * 401 wrong or locked code, 410 the enrollment expired, 409 already enabled.
 * @returns {Promise<{ factorId: string, codes: string[] }>}
 */
export async function confirmMfaEnrollment(client, { factorId, code }, { signal } = {}) {
  const { data } = await client.post(MfaPath.confirmation, { factorId, code }, { ...LOCAL, signal });
  return { factorId: data.factorId, codes: data.codes };
}

/**
 * POST /auth/mfa/recovery-codes/rotation: invalidates every recovery code and returns ten new ones, once. 401 when the
 * identity has no enabled factor.
 * @returns {Promise<{ factorId: string, codes: string[] }>}
 */
export async function rotateRecoveryCodes(client, { signal } = {}) {
  const { data } = await client.post(MfaPath.recoveryCodeRotation, undefined, { ...LOCAL, signal });
  return { factorId: data.factorId, codes: data.codes };
}
