// Public API of the `iam` feature. Other features and src/app may import ONLY from this file
// (as '@features/iam'). Everything else in this folder is private. See .rules/RULES.md §8.

// Session (SYS-007). src/app creates the store and wires it into the HTTP client.
export { createSessionStore, SessionStatus } from './utils/session-store.js';
export { createTokenSource } from './api/token-sources.js';
export { SessionProvider } from './components/SessionProvider.jsx';
export { MfaSetupCta } from './components/MfaSetupCta.jsx';
export { AccountMenu } from './components/AccountMenu.jsx';
export { useSession } from './hooks/session-context.js';
export { useCurrentIdentity } from './hooks/useCurrentIdentity.js';
export { iamKeys, currentIdentityKey } from './api/identity-keys.js';
export { invalidateIdentityOnForbidden } from './api/current-identity-api.js';

// Routing and access (SYS-008). Guards control rendering only; the backend authorizes every request.
export { Access, evaluateAccess, IAM_PATHS, safeReturnPath } from './utils/access.js';
export { useAccess } from './hooks/useAccess.js';
export { CallbackRoute, RequireAccess, RequireSession, SignInRoute } from './components/RouteGuards.jsx';
export { SignInPage } from './pages/SignInPage.jsx';
export { AccessDeniedPage } from './pages/AccessDeniedPage.jsx';
export { EnrollMfaPage } from './pages/EnrollMfaPage.jsx';

// Step-up (SYS-010): guarded mutations run through useStepUp().withStepUp(run, { action, targetRef }).
export { StepUpProvider } from './components/StepUpProvider.jsx';
export { StepUpCancelledError, useStepUp } from './hooks/step-up-context.js';
export { StepUpAction, STEP_UP_HEADER } from './api/step-up-api.js';
