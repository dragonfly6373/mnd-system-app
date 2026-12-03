// Route guards (SYS-008). They decide what renders and where to navigate; the backend still authorizes every
// request, so a 403 can always happen (handled by the page's error state or AccessDeniedPage).
import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { useAccess } from '../hooks/useAccess.js';
import { useSession } from '../hooks/session-context.js';
import { AccessDeniedPage } from '../pages/AccessDeniedPage.jsx';
import { IAM_PATHS, needsPlatformGrant, safeReturnPath } from '../utils/access.js';
import { SessionStatus } from '../utils/session-store.js';

export function SigningIn() {
  return (
    <main id="main-content" className="auth-layout">
      <LoadingState label="Signing you in…" />
    </main>
  );
}

const here = (location) => `${location.pathname}${location.search}${location.hash}`;

/**
 * Parent route of everything protected. A live session renders the child routes; a signed-out one is sent to the
 * sign-in page, remembering where the person was (after an explicit sign-out the next person starts at home).
 */
export function RequireSession() {
  const { status } = useSession();
  const location = useLocation();
  if (status === SessionStatus.SIGNING_IN) return <SigningIn />;
  if (status === SessionStatus.AUTHENTICATED) return <Outlet />;
  const state = status === SessionStatus.LOGGED_OUT ? undefined : { from: here(location) };
  return <Navigate to={IAM_PATHS.signIn} replace state={state} />;
}

/** The sign-in route: shown while signed out; a live session moves on to the safe return location. */
export function SignInRoute({ children }) {
  const { status, actions } = useSession();
  const location = useLocation();
  if (status === SessionStatus.SIGNING_IN) return <SigningIn />;
  if (status === SessionStatus.AUTHENTICATED) {
    return <Navigate to={safeReturnPath(location.state?.from ?? actions.getReturnPath())} replace />;
  }
  return children;
}

/** /auth/callback: the issuer redirect is processed at app start (src/app); wait for it, then move on. */
export function CallbackRoute() {
  const { status, actions } = useSession();
  if (status === SessionStatus.SIGNING_IN) return <SigningIn />;
  if (status === SessionStatus.AUTHENTICATED) return <Navigate to={safeReturnPath(actions.getReturnPath())} replace />;
  return <Navigate to={IAM_PATHS.signIn} replace />;
}

/**
 * Per-route permission check against GET /iam/me. A missing permission renders the access-denied page in place,
 * keeping the URL. A person whose platform grant list is empty (no MFA, or no role) is sent to the enrollment
 * explanation for every route that needs a platform code. While /iam/me loads, a permission rule waits; if it
 * failed, the route renders and the backend's 403 decides.
 */
export function RequireAccess({ rule, children }) {
  const { grants, evaluate, isLoading } = useAccess();
  const verdict = evaluate(rule);
  if (verdict === 'denied') {
    if (grants.known && grants.platform.size === 0 && needsPlatformGrant(rule)) return <Navigate to={IAM_PATHS.enrollMfa} replace />;
    return <AccessDeniedPage />;
  }
  if (verdict === 'unverified' && isLoading) return <LoadingState label="Checking your access…" />;
  return children;
}
