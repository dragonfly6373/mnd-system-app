import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { MFA_COPY } from '../utils/mfa-copy.js';
import { useSession } from '../hooks/session-context.js';

/** Forced re-authentication: the full sign-out of user decision 2026-12-04 (D6), then a new sign-in asks for the code. */
export function SignInAgainPanel({ title = MFA_COPY.signInAgainTitle, children }) {
  const { actions } = useSession();
  return (
    <Card title={title}>
      {children}
      <Alert tone="info">{MFA_COPY.signInAgain}</Alert>
      <p className="text-muted">{MFA_COPY.signInAgainWhy}</p>
      <div className="inline">
        <Button variant="primary" icon="logout" onClick={() => actions.logout()}>{MFA_COPY.signOutButton}</Button>
      </div>
    </Card>
  );
}
