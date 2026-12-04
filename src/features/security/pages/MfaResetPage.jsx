import { useRef, useState } from 'react';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { ConfirmDialog } from '@common/components/ui/ConfirmDialog.jsx';
import { TextInput } from '@common/components/ui/Field.jsx';
import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { MfaResetProblem } from '../components/MfaResetProblem.jsx';
import { useMfaReset } from '../hooks/useMfaReset.js';
import { COPY, validateIdentityId } from '../utils/mfa-reset.js';

/** Administrative MFA reset (SYS-021): typed identity id, confirmation naming it, step-up, server-confirmed result. */
export function MfaResetPage() {
  const { notify } = useNotify();
  const reset = useMfaReset();
  const [identityId, setIdentityId] = useState('');
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  // TanStack reports `isPending` one tick late, so a fast double click needs its own guard (one proof per intent).
  const busy = useRef(false);

  const ask = (event) => {
    event.preventDefault();
    const problem = validateIdentityId(identityId);
    setError(problem);
    if (problem) return;
    reset.reset();
    setConfirm(identityId.trim());
  };
  const run = () => {
    if (busy.current) return;
    busy.current = true;
    reset.mutate(confirm, {
      onSuccess: () => {
        notify({ title: 'Multi-factor authentication reset', body: `${confirm} was signed out everywhere and must set it up again.`, tone: 'success' });
        setConfirm(null);
        setIdentityId('');
      },
      onSettled: () => { busy.current = false; },
    });
  };

  return (
    <div className="stack">
      <p className="text-muted">{COPY.intro}</p>
      <Card title="Reset multi-factor authentication" level={2}>
        <form className="stack" onSubmit={ask} noValidate>
          <TextInput label="Identity ID" help="The identity service ID of the person (not an e-mail address)." value={identityId} onChange={(event) => setIdentityId(event.target.value)} error={error} required autoComplete="off" spellCheck={false} />
          <div><Button type="submit" variant="danger">Reset authenticator</Button></div>
        </form>
      </Card>
      <ConfirmDialog
        open={Boolean(confirm)}
        title="Reset this person's authenticator?"
        confirmLabel="Reset authenticator"
        pendingLabel="Resetting…"
        pending={reset.isPending}
        onConfirm={run}
        onCancel={() => setConfirm(null)}
      >
        <div className="stack">
          <p>The authenticator app and recovery codes of identity "{confirm}" are removed and every session of that person ends. They must set up multi-factor authentication again. This cannot be undone. You will be asked to verify your identity.</p>
          <MfaResetProblem error={reset.error} />
        </div>
      </ConfirmDialog>
    </div>
  );
}
