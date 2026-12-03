import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router';
import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { AuthFailure } from '../components/AuthFailure.jsx';
import { AuthPanel } from '../components/AuthPanel.jsx';
import { useSession } from '../hooks/session-context.js';
import { SessionStatus } from '../utils/session-store.js';
import { SIGN_IN_COPY } from '../utils/sign-in-copy.js';

// Dead code in production: `import.meta.env.DEV` is replaced by `false` at build time.
const DevTokenForm = import.meta.env.DEV ? lazy(() => import('./DevTokenForm.jsx')) : null;

const NOTICE = {
  [SessionStatus.EXPIRED]: { tone: 'warning', text: SIGN_IN_COPY.expired },
  [SessionStatus.LOGGED_OUT]: { tone: 'success', text: SIGN_IN_COPY.loggedOut },
};

/** Anonymous, expired and logged-out states. After sign-in the person returns to where they were (router state or the opened path). */
export function SignInPage() {
  const location = useLocation();
  const { status, busy, failure, signInKind, actions } = useSession();
  const notice = !failure && NOTICE[status];

  return (
    <AuthPanel title={SIGN_IN_COPY.title} description={SIGN_IN_COPY.description}>
      {notice && <Alert tone={notice.tone} live="polite">{notice.text}</Alert>}
      <AuthFailure failure={failure} />
      {signInKind === 'redirect' && (
        <div className="inline">
          <Button variant="primary" pending={busy} pendingLabel={SIGN_IN_COPY.redirecting} onClick={() => actions.signIn({ returnTo: location.state?.from ?? actions.getReturnPath() })}>
            {SIGN_IN_COPY.continue}
          </Button>
        </div>
      )}
      {signInKind === 'manual' && DevTokenForm && (
        <Suspense fallback={null}>
          <DevTokenForm onSubmit={actions.signInWithAccessToken} />
        </Suspense>
      )}
      {signInKind === 'unavailable' && (
        <Alert tone="danger" live="assertive">{SIGN_IN_COPY.unavailable}</Alert>
      )}
    </AuthPanel>
  );
}
