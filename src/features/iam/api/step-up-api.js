// Step-up routes (ADR-029): contract in .rules/specs/backend-contract-inventory.md, rows R2 to R4. The proof must come
// from the backend that verifies it; which backend that is after the IAM cutover is open point C-1 (the gateway rule).
// Each function takes the shared HTTP client. Nothing here keeps a code or a proof.

/**
 * POST /auth/step-up: sends a code to the account phone.
 * @returns {Promise<{ challengeId: string, maskedPhone: string, expiresAt: string }>}
 */
export async function requestStepUp(client, { action, targetRef }) {
  const { data } = await client.post('/auth/step-up', { action, targetRef });
  return data;
}

/**
 * POST /auth/step-up/completion (phone code).
 * @returns {Promise<{ stepUpToken: string, action: string, targetRef: string, method: 'PHONE_OTP'|'TOTP', expiresAt: string }>}
 */
export async function completeStepUp(client, { challengeId, code }) {
  const { data } = await client.post('/auth/step-up/completion', { challengeId, code });
  return data;
}

/** POST /auth/step-up/totp (authenticator code). Same response as the phone completion. */
export async function completeStepUpWithTotp(client, { action, targetRef, code }) {
  const { data } = await client.post('/auth/step-up/totp', { action, targetRef, code });
  return data;
}

/** IAM StepUpAction values (append-only on the backend). This app uses PLATFORM_ROLE_CHANGE; a new value is a SYSTEM-REQ. */
export const StepUpAction = Object.freeze({
  ACCOUNT_PHONE_CHANGE: 'ACCOUNT_PHONE_CHANGE',
  STORE_SETTINGS_CHANGE: 'STORE_SETTINGS_CHANGE',
  PAYMENT_METHOD_CHANGE: 'PAYMENT_METHOD_CHANGE',
  PLATFORM_ROLE_CHANGE: 'PLATFORM_ROLE_CHANGE',
  PAYMENT_REFUND: 'PAYMENT_REFUND',
  IDENTITY_LINK: 'IDENTITY_LINK',
});

/** Header the guarded mutation carries the single-use proof in. */
export const STEP_UP_HEADER = 'X-Step-Up-Token';
