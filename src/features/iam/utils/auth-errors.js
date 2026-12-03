// Wording for failures in the sign-in and verification steps. Generic copy (e.g. a 401 reading "Session expired") is
// wrong here: in these steps a 401 means a rejected identity or code.
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';

const GENERIC = 'Sign-in could not be completed. Try again.';

const BY_STEP = {
  idp: GENERIC,
  token: 'That value is not a readable access token. Paste the whole token.',
  'step-up': 'The verification could not be completed. Try again.',
  renew: 'Your session could not be renewed, so you were signed out. Sign in again to continue.',
};

// Step-up (SYS-010): wording per failure kind. A 429 uses the common rate-limit text below, which names the limits.
const BY_STEP_KIND = {
  'step-up': {
    [ErrorKind.VALIDATION]: 'That code is not correct. Try again.',
    [ErrorKind.UNAUTHORIZED]: 'That code was not accepted. Try again.',
    [ErrorKind.CONFLICT]: 'That code has expired or was already used. Request a new one.',
    [ErrorKind.RATE_LIMITED]:
      'Too many verification codes were requested. Codes are limited to 2 per 5 minutes and 5 per day. Wait, then try again, or use your authenticator app.',
  },
};

const BY_KIND = {
  [ErrorKind.RATE_LIMITED]: 'Too many attempts. Wait a minute, then try again.',
  [ErrorKind.SERVER]: 'The server could not complete this step. Try again in a moment.',
  [ErrorKind.NETWORK]: 'Cannot reach the server. Check your connection, then try again.',
};

/** @returns {{ message: string, requestId: string|null } | null} */
export function describeAuthFailure(failure) {
  if (!failure) return null;
  const { step, error } = failure;
  if (!isApiRequestError(error)) return { message: BY_STEP[step] ?? GENERIC, requestId: null };
  return { message: BY_STEP_KIND[step]?.[error.kind] ?? BY_KIND[error.kind] ?? BY_STEP[step] ?? GENERIC, requestId: error.requestId };
}
