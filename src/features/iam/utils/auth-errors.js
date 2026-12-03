// Wording for failures in the sign-in step. Generic copy (e.g. a 401 reading "Session expired") is wrong here.
import { ErrorKind, isApiRequestError } from '@common/api/api-error.js';

const GENERIC = 'Sign-in could not be completed. Try again.';

const BY_STEP = {
  idp: GENERIC,
  token: 'That value is not a readable access token. Paste the whole token.',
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
  return { message: BY_KIND[error.kind] ?? BY_STEP[step] ?? GENERIC, requestId: error.requestId };
}
