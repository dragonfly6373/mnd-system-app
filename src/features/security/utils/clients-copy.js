// Operator-facing wording of the client provisioning screen (kept out of the JSX so a translation is a data change).
export const COPY = Object.freeze({
  intro:
    'Register the machine clients of the platform: a service client (for example the store API) gets credentials, a Mini App client is public and gets none. Every change asks you to verify your identity. The identity service lists no clients, so each ID is typed.',
  idHelp: '3 to 64 characters: lower-case letters, digits, dots, underscores or hyphens.',
});

/** Tells the person why a write was refused, in the words of the backend's status. Null = use the generic error state. */
export function clientProblem(error, { rotating = false } = {}) {
  if (!error) return null;
  switch (error.kind) {
    case 'validation': return `The identity service refused the input: ${error.message}`;
    case 'forbidden': return 'You do not have permission to manage clients, or the verification was not accepted. Nothing was changed.';
    case 'conflict': return 'A client with this ID already exists. IDs cannot be reused or changed: choose another ID.';
    case 'not-found': return rotating
      ? 'No machine client has this ID. Mini App clients are public and have no secret to rotate. Check the ID.'
      : 'The client was not found.';
    default: return null;
  }
}
