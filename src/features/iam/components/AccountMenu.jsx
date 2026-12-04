import { Button, LinkButton } from '@common/components/ui/Button.jsx';
import { Popover } from '@common/components/ui/Popover.jsx';
import { IAM_PATHS } from '../utils/access.js';
import { useCurrentIdentity } from '../hooks/useCurrentIdentity.js';
import { useSession } from '../hooks/session-context.js';

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

/**
 * Header account menu on the shared Popover (a disclosure, not an ARIA menu): who is signed in, when the session
 * ends, sign out. The session ends with the access token; there is no refresh (SYS-007).
 */
export function AccountMenu() {
  const { expiresAt, actions } = useSession();
  const { me } = useCurrentIdentity();
  return (
    <Popover label="Account" buttonProps={{ icon: 'account-circle' }}>
      {({ close }) => (
        <>
          <p className="text-small text-muted">Signed in{me?.email ? ` as ${me.email}` : ''}</p>
          {expiresAt && (
            <p className="text-small">
              Your session ends at <time dateTime={expiresAt}>{timeFormat.format(new Date(expiresAt))}</time>. You will need to sign in again then.
            </p>
          )}
          {me?.mfaEnabled === false && (
            <LinkButton to={IAM_PATHS.enrollMfa} icon="shield-check-outline" onClick={close}>
              Multi-factor authentication setup
            </LinkButton>
          )}
          <Button
            icon="logout"
            onClick={() => {
              close();
              actions.logout();
            }}
          >
            Sign out
          </Button>
        </>
      )}
    </Popover>
  );
}
