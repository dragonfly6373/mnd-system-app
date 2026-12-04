import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { MfaSetupCta, useCurrentIdentity } from '@features/iam';
import { PlatformHome } from '@features/system';

/** The platform home (SYS-011): the identity state first, then the dashboard summary for the grants. */
export function HomePage() {
  const { me, grants, isLoading, error, refetch } = useCurrentIdentity();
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
        <p className="text-small text-muted">
          Signed in. Platform permissions: {me.platformPermissions.length}.
          {!me.mfaEnabled && " Multi-factor authentication is not enabled for this account."}
        </p>
      )}
      <MfaSetupCta me={me} />
      {me && <PlatformHome grants={grants} />}
    </section>
  );
}
