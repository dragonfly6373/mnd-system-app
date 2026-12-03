import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';

/** Placeholder home for the signed-in state; the shell and the home page replace it (SYS-009, SYS-011). */
export function HomePlaceholder({ me, isLoading, error, onRetry, onSignOut }) {
  return (
    <main id="main-content" className="auth-layout">
      <section className="auth-panel card stack" aria-labelledby="home-title">
        <h1 id="home-title">MND System</h1>
        {isLoading && <p role="status">Loading your access…</p>}
        {error && (
          <Alert tone="danger" live="assertive" actions={<Button onClick={onRetry}>Try again</Button>}>
            Your access could not be loaded.
            {error.requestId ? ` Reference: ${error.requestId}` : ''}
          </Alert>
        )}
        {me && (
          <p>
            Signed in. Platform permissions: {me.platformPermissions.length}.
            {!me.mfaEnabled && ' Multi-factor authentication is not enabled for this account.'}
          </p>
        )}
        <div className="inline"><Button onClick={onSignOut}>Sign out</Button></div>
      </section>
    </main>
  );
}
