// Input rules for the client provisioning screen. IAM decides (MachineClientService, MachineClientAdministrationService);
// these checks only save a round trip and say what is wrong in the person's words.

/** `MachineClientService.CLIENT_ID`: lower-case letters, digits, dot, underscore, hyphen; 3 to 64 characters, no leading symbol. */
export const CLIENT_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{2,63}$/;

/** The scopes an operator may grant (`MachineClientAdministrationContract.GRANTABLE_SCOPES`); value = what the service may do. */
export const GRANTABLE_SCOPES = Object.freeze([
  { value: 'iam.store_directory.write', label: 'Write the store directory', help: 'Push stores and their owners to the identity service.' },
  { value: 'iam.step_up.consume', label: 'Consume step-up proofs', help: 'Accept a verification proof on behalf of a person.' },
  { value: 'iam.phone_verification.read', label: 'Read phone verification', help: 'Look up whether a phone number is verified.' },
  { value: 'iam.api_keys.introspect', label: 'Introspect API keys', help: 'Check an API key and its permissions.' },
  { value: 'iam.zalo_location.resolve', label: 'Resolve Zalo locations', help: 'Exchange a Zalo location token for a place.' },
]);

export function validateClientId(value) {
  const text = (value ?? '').trim();
  if (!text) return 'Enter the client ID.';
  if (!CLIENT_ID_PATTERN.test(text)) return 'Use 3 to 64 characters: lower-case letters, digits, dots, underscores or hyphens, starting with a letter or digit.';
  return null;
}

export function validateScopes(scopes) {
  return scopes.length ? null : 'Choose at least one scope.';
}

/** Keeps the order of the catalogue so the request does not depend on the click order. */
export const orderScopes = (chosen) => GRANTABLE_SCOPES.map((scope) => scope.value).filter((value) => chosen.includes(value));
