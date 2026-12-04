import { EmptyState } from '@common/components/feedback/EmptyState.jsx';
import { LinkButton } from '@common/components/ui/Button.jsx';
import { iamRoutesLive } from '@common/config/env.js';
import { useCurrentIdentity } from '../hooks/useCurrentIdentity.js';
import { ENROLL_COPY } from '../utils/enroll-copy.js';
import { MfaSetupPage } from './MfaSetupPage.jsx';

/**
 * Shown to a person whose platform permission list is empty. Platform permissions are effective only with an enabled
 * MFA factor, and only for a session that passed the MFA step (IAM ADR-004 D4), so the explanation depends on the
 * identity. With the IAM routes live (`iamRoutesLive()`, the gateway routes `/api/auth/mfa/**` to IAM) this app builds
 * the setup screen itself (user decision 2026-12-04 (I1), SYS-045). Without it the page stays guidance text only:
 * store-api's own enrollment would write a factor IAM does not read.
 */
export function EnrollMfaPage() {
  return iamRoutesLive() ? <MfaSetupPage /> : <EnrollGuidance />;
}

function EnrollGuidance() {
  const { me, error } = useCurrentIdentity();
  const copy = !me || error ? ENROLL_COPY.unknown : me.mfaEnabled ? ENROLL_COPY.noPermissions : ENROLL_COPY.enroll;
  return (
    <EmptyState title={copy.title} actions={<LinkButton to="/">Go to the home page</LinkButton>}>
      {copy.body.map((line) => <p key={line} className="text-muted">{line}</p>)}
    </EmptyState>
  );
}
