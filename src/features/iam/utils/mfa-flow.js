// Pure helpers of the MFA setup screen: validation, wording of failures, formatting of the secret and the recovery codes.
// Plain module, no React. Nothing here logs or stores a secret.
import { ErrorKind } from '@common/api/api-error.js';
import { MFA_COPY, MFA_PROBLEMS } from './mfa-copy.js';

export const TOTP_DIGITS = 6;
const CODE = /^\d{6}$/;

/** A six-digit authenticator code (TOTP, 30 s). The server decides whether it is right; this only guards the shape. */
export const isValidTotpCode = (value) => CODE.test(String(value ?? ''));

/** The setup key in groups of four, for reading and typing ("JBSW Y3DP EHPK 3PXP"). The copied value is the raw key. */
export function groupSecret(secret) {
  return String(secret ?? '').replace(/\s+/g, '').replace(/(.{4})(?=.)/g, '$1 ');
}

/** Only an `otpauth://` URI is ever offered as a link; anything else from the wire is dropped. */
export const safeOtpauthUri = (uri) => (typeof uri === 'string' && /^otpauth:\/\/totp\//i.test(uri) ? uri : null);

/** The text file offered for download (and copied): one code per line. */
export function recoveryCodesText(codes) {
  return `${MFA_COPY.codes.heading}\n\n${codes.join('\n')}\n`;
}

/** `attemptsRemaining` when the API says so (an error entry with a non-negative integer), else null. */
function attemptsLeft(error) {
  for (const entry of error?.errors ?? []) {
    const value = entry?.attemptsRemaining ?? entry?.remainingAttempts;
    if (Number.isInteger(value) && value >= 0) return value;
  }
  return null;
}

/**
 * Maps a failure of one of the three routes to a problem (`{ kind, title, body, retry, requestId }`).
 * Branches on the HTTP status (RULES §9), never on message text. `step` = 'start' | 'confirm' | 'rotate'.
 */
export function classifyMfaError(error, step) {
  const result = (kind, problem) => ({ kind, ...problem, requestId: error?.requestId ?? null });
  if (error?.kind === ErrorKind.NETWORK) return result('network', MFA_PROBLEMS.unreachable);
  if (error?.status === 409) return result('already-enabled', MFA_PROBLEMS.alreadyEnabled);
  if (error?.status === 410) return result('expired', MFA_PROBLEMS.expired);
  if (error?.status === 429) return result('locked', MFA_PROBLEMS.locked);
  if (error?.status === 404) return result('not-available', MFA_PROBLEMS.notAvailable);
  if (error?.status === 401 || error?.status === 400) {
    if (step === 'confirm') {
      const left = attemptsLeft(error);
      return left === 0 ? result('locked', MFA_PROBLEMS.locked) : result('wrong-code', left === null ? MFA_PROBLEMS.wrongCode : MFA_PROBLEMS.wrongCodeLeft(left));
    }
    if (step === 'rotate') return result('no-factor', MFA_PROBLEMS.noFactor);
    return result('not-accepted', MFA_PROBLEMS.notAccepted);
  }
  if (error?.kind === ErrorKind.SERVER) return result('server', MFA_PROBLEMS.server);
  return result('other', MFA_PROBLEMS.other);
}
