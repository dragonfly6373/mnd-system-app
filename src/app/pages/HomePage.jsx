import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { useCurrentIdentity } from '@features/iam';

/** Placeholder home for the signed-in state; the dashboard summary replaces it (SYS-011). */
export function HomePage() {
  const { me, isLoading, error, refetch } = useCurrentIdentity();
  return (
    <section className="stack">
      {isLoading && <p role="status">Loading your access…</p>}
      {error && (
        <Alert tone="danger" live="assertive" actions={<Button onClick={() => refetch()}>Try again</Button>}>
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
    </section>
  );
}
