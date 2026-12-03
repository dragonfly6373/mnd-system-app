import { EmptyState } from '@common/components/feedback/EmptyState.jsx';
import { LinkButton } from '@common/components/ui/Button.jsx';
import { useCurrentIdentity } from '../hooks/useCurrentIdentity.js';
import { ENROLL_COPY } from '../utils/enroll-copy.js';

/**
 * Shown to a person whose platform permission list is empty. Platform permissions are effective only with an enabled
 * MFA factor, and only for a session that passed the MFA step (IAM ADR-004 D4), so the explanation depends on the
 * identity. No enrollment link yet: the target is open (SR-02, `SYSTEM-REQ-2026-12-04-operator-mfa-enrollment-target`), so the page is guidance text only.
 */
export function EnrollMfaPage() {
  const { me, error } = useCurrentIdentity();
  const copy = !me || error ? ENROLL_COPY.unknown : me.mfaEnabled ? ENROLL_COPY.noPermissions : ENROLL_COPY.enroll;
  return (
    <EmptyState title={copy.title} actions={<LinkButton to="/">Go to the home page</LinkButton>}>
      {copy.body.map((line) => <p key={line} className="text-muted">{line}</p>)}
    </EmptyState>
  );
}
