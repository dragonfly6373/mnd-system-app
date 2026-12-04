// Input rules and wording of the MFA reset screen. IAM decides; these checks only save a round trip.
const ID_PATTERN = /^[^\s/?#\\]{1,255}$/;

/** No route looks identities up (SR-05), so the IAM identity id is typed. */
export function validateIdentityId(value) {
  const text = (value ?? '').trim();
  if (!text) return 'Enter the identity ID of the person.';
  if (!ID_PATTERN.test(text)) return 'The identity ID has no spaces or slashes and is at most 255 characters.';
  return null;
}

export const COPY = Object.freeze({
  intro:
    'Use this only when a person has lost their authenticator app and cannot reset it themselves. The reset removes their authenticator and recovery codes and signs them out everywhere; they set up multi-factor authentication again at their next sign-in. You will be asked to verify your identity. No screen looks people up yet, so type the identity ID.',
});

export function resetProblem(error) {
  if (!error) return null;
  switch (error.kind) {
    case 'forbidden': return 'You do not have permission to reset multi-factor authentication, or the verification was not accepted. Nothing was changed.';
    case 'conflict': return 'Nothing was reset: this is your own identity (use the self-service reset on the sign-in page), or the person has no authenticator set up.';
    case 'not-found': return 'No identity has this ID. Check it and try again.';
    case 'validation': return `The identity service refused the input: ${error.message}`;
    default: return null;
  }
}
