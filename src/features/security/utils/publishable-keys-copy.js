// Operator-facing wording of the publishable keys screen (kept out of the JSX so a translation is a data change).
export const COPY = Object.freeze({
  intro:
    'Publishable keys identify a storefront to the store API. They are safe to embed in a browser, but each one can be revoked. Enter the store ID to see its keys. A store picker is not available yet (SR-08), so the ID is typed.',
  secretWarning: 'This publishable key is shown once. It cannot be read again; if it is lost, create a new key and revoke this one.',
  revokedUpdate: 'This key is revoked: channels can be removed from it, but none can be added.',
  conflictHint: 'The key changed since the list was loaded, or the change is not allowed for its state. The list was reloaded.',
});

/** Tells the person why a write was refused, in the words of the backend's status. */
export function writeProblem(error) {
  if (!error) return null;
  switch (error.kind) {
    case 'forbidden': return 'You do not have access to change keys of this store.';
    case 'not-found': return 'The store or the key was not found. Check the store ID.';
    case 'conflict': return COPY.conflictHint;
    case 'unprocessable': return `${error.message} A revoked key cannot gain channels.`;
    default: return null;
  }
}
