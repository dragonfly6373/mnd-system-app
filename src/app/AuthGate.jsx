import { useEffect } from 'react';
import { SessionStatus, SignInPage, useCurrentIdentity, useSession } from '@features/iam';
import { HomePlaceholder } from './HomePlaceholder.jsx';

/**
 * Temporary gate until the route table and shell arrive (SYS-008/SYS-009): handles the issuer callback, then shows
 * the sign-in page or the signed-in placeholder.
 */
export function AuthGate() {
  const { status, actions } = useSession();
  useEffect(() => {
    actions.start({
      url: new URL(globalThis.location.href),
      replaceUrl: (path) => globalThis.history.replaceState(null, '', path),
    });
  }, [actions]);

  if (status === SessionStatus.SIGNING_IN) {
    return <main id="main-content" className="auth-layout"><p role="status">Signing you in…</p></main>;
  }
  if (status === SessionStatus.AUTHENTICATED) return <SignedIn />;
  return <SignInPage returnTo={actions.getReturnPath()} />;
}

function SignedIn() {
  const { me, isLoading, error, refetch } = useCurrentIdentity();
  const { actions } = useSession();
  return <HomePlaceholder me={me} isLoading={isLoading} error={error} onRetry={refetch} onSignOut={actions.logout} />;
}
