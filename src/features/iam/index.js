// Public API of the `iam` feature. Other features and src/app may import ONLY from this file
// (as '@features/iam'). Everything else in this folder is private. See .rules/RULES.md §8.

// Session (SYS-007). src/app creates the store and wires it into the HTTP client.
export { createSessionStore, SessionStatus } from './utils/session-store.js';
export { createTokenSource } from './api/token-sources.js';
export { SessionProvider } from './components/SessionProvider.jsx';
export { useSession } from './hooks/session-context.js';
export { useCurrentIdentity } from './hooks/useCurrentIdentity.js';
export { iamKeys, currentIdentityKey } from './api/identity-keys.js';
export { invalidateIdentityOnForbidden } from './api/current-identity-api.js';
export { safeReturnPath } from './utils/return-path.js';
export { SignInPage } from './pages/SignInPage.jsx';
