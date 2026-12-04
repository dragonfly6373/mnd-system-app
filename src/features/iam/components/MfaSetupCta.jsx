import { Alert } from '@common/components/ui/Alert.jsx';
import { LinkButton } from '@common/components/ui/Button.jsx';
import { IAM_PATHS } from '../utils/access.js';

/**
 * Call to action for an operator whose account has no MFA factor: platform grants need one, and the home page is a
 * session-level route that never sends the person to the setup page by itself. The link goes to `/enroll-mfa`, which
 * shows the setup screen when `iamRoutesLive()` and the guidance text otherwise (EnrollMfaPage decides). Not shown
 * unless the identity is loaded and `mfaEnabled` is false.
 */
export function MfaSetupCta({ me }) {
  if (!me || me.mfaEnabled !== false) return null;
  return (
    <Alert
      tone="warning"
      title="Multi-factor authentication is not enabled"
      actions={<LinkButton to={IAM_PATHS.enrollMfa} variant="primary" icon="shield-check-outline">Set up multi-factor authentication</LinkButton>}
    >
      Platform operations need a second sign-in factor. Set it up to unlock your platform access.
    </Alert>
  );
}
