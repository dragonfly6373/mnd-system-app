import { useRef, useState } from 'react';
import { Alert } from '@common/components/ui/Alert.jsx';
import { Button, LinkButton } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { ConfirmDialog } from '@common/components/ui/ConfirmDialog.jsx';
import { UnsavedChangesPrompt } from '@common/components/ui/UnsavedChangesPrompt.jsx';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { useUnsavedChanges } from '@common/hooks/useUnsavedChanges.js';
import { CodeField } from '../components/CodeField.jsx';
import { QrSlot } from '../components/QrSlot.jsx';
import { RecoveryCodesPanel } from '../components/RecoveryCodesPanel.jsx';
import { SignInAgainPanel } from '../components/SignInAgainPanel.jsx';
import { useCurrentIdentity } from '../hooks/useCurrentIdentity.js';
import { useMfaSetup } from '../hooks/useMfaSetup.js';
import { MFA_COPY } from '../utils/mfa-copy.js';
import { classifyMfaError, groupSecret, isValidTotpCode, safeOtpauthUri } from '../utils/mfa-flow.js';

const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

function Problem({ problem }) {
  if (!problem) return null;
  return (
    <Alert tone="danger" live="assertive" title={problem.title}>
      {problem.requestId ? `${problem.body} Request reference: ${problem.requestId}.` : problem.body}
    </Alert>
  );
}

/**
 * Operator MFA setup on IAM's JSON routes (user decision 2026-12-04 (I1), SYS-045). Views: `intro` (no factor yet) ->
 * `scan` (setup key + code) -> `codes` (recovery codes, once) -> `signin` (forced re-authentication); `already` for an
 * identity that has a factor (rotation of recovery codes lives there). The setup key and the recovery codes are held in
 * this component's state only: never logged, put in a URL, a cache or storage, and gone when the person leaves.
 */
export function MfaSetupPage() {
  const { me, isLoading, error } = useCurrentIdentity();
  const { notify } = useNotify();
  const [view, setView] = useState(null); // null = decided by the identity
  const [enrollment, setEnrollment] = useState(null); // { factorId, secret, otpauthUri, expiresAt }
  const [codes, setCodes] = useState(null); // { codes, source: 'enrollment' | 'rotation' }
  const [saved, setSaved] = useState(false);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const busy = useRef(false); // `isPending` is one tick late: a fast double click needs its own guard

  const { start, confirm, rotate } = useMfaSetup({
    onEnrollment: setEnrollment,
    onCodes: (next) => { setCodes(next); setSaved(false); },
  });

  // Leaving with unsaved recovery codes loses them for good.
  const unsaved = Boolean(codes) && !saved;
  const blocker = useUnsavedChanges(unsaved);

  const run = (mutation, variables, step, onSuccess) => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    mutation.mutate(variables, {
      onSuccess: () => { mutation.reset(); onSuccess?.(); },
      onError: (failure) => {
        mutation.reset();
        const next = classifyMfaError(failure, step);
        if (next.kind === 'already-enabled') {
          setEnrollment(null);
          setCode('');
          setView('already');
        } else {
          setProblem(next);
          if (next.kind === 'wrong-code') setCode('');
        }
      },
      onSettled: () => { busy.current = false; },
    });
  };

  const begin = () => {
    setCode('');
    setEnrollment(null);
    run(start, undefined, 'start', () => setView('scan'));
  };
  const submitCode = (event) => {
    event.preventDefault();
    if (!isValidTotpCode(code)) return;
    run(confirm, { factorId: enrollment.factorId, code }, 'confirm', () => {
      setEnrollment(null); // the setup key is no longer needed
      setCode('');
      setView('codes');
    });
  };
  const replaceCodes = () => {
    setConfirmRotate(false);
    run(rotate, undefined, 'rotate', () => setView('rotated'));
  };
  const copySecret = async () => {
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      notify({ tone: 'success', title: MFA_COPY.copied });
    } catch {
      notify({ tone: 'warning', title: MFA_COPY.copyFailed });
    }
  };

  if (view === null && isLoading) return <LoadingState label="Loading your account…" />;
  const current = view ?? (me && !error ? (me.mfaEnabled ? 'already' : 'intro') : 'unknown');

  let body;
  if (current === 'unknown') {
    body = (
      <Alert tone="warning" actions={<LinkButton to="/">{MFA_COPY.home}</LinkButton>}>{MFA_COPY.cannotLoad}</Alert>
    );
  } else if (current === 'intro') {
    body = (
      <Card title="Set up multi-factor authentication">
        {MFA_COPY.intro.map((line) => <p key={line} className="text-muted">{line}</p>)}
        <Problem problem={problem} />
        <div className="inline">
          <Button variant="primary" pending={start.isPending} pendingLabel={MFA_COPY.starting} onClick={begin}>{MFA_COPY.start}</Button>
        </div>
      </Card>
    );
  } else if (current === 'scan' && enrollment) {
    const uri = safeOtpauthUri(enrollment.otpauthUri);
    const retry = !problem || problem.retry;
    body = (
      <Card title={MFA_COPY.stepScan}>
        <p className="text-muted">{MFA_COPY.stepScanHelp}</p>
        <QrSlot uri={uri} />
        <p>
          <span className="text-small text-muted">{MFA_COPY.secretLabel}</span><br />
          <code className="text-mono" aria-label={MFA_COPY.secretLabel}>{groupSecret(enrollment.secret)}</code>
        </p>
        <div className="inline">
          <Button icon="content-copy" onClick={copySecret}>{MFA_COPY.copySecret}</Button>
          {uri && <a className="button" href={uri}>{MFA_COPY.openApp}</a>}
        </div>
        {enrollment.expiresAt && <p className="text-small text-muted">{MFA_COPY.expiresAt(timeFormat.format(new Date(enrollment.expiresAt)))}</p>}
        <Problem problem={problem} />
        {retry ? (
          <form className="stack" onSubmit={submitCode} noValidate>
            <CodeField
              label={MFA_COPY.codeLabel}
              help={MFA_COPY.codeHelp}
              value={code}
              onChange={setCode}
              invalid={problem?.kind === 'wrong-code'}
              disabled={confirm.isPending}
            />
            <div className="inline">
              <Button type="submit" variant="primary" disabled={!isValidTotpCode(code)} pending={confirm.isPending} pendingLabel={MFA_COPY.confirming}>{MFA_COPY.confirm}</Button>
            </div>
          </form>
        ) : (
          <div className="inline">
            <Button variant="primary" pending={start.isPending} pendingLabel={MFA_COPY.starting} onClick={begin}>{MFA_COPY.restart}</Button>
          </div>
        )}
      </Card>
    );
  } else if (current === 'scan') {
    body = <LoadingState label="Starting setup…" />;
  } else if (current === 'codes' && codes) {
    body = <RecoveryCodesPanel codes={codes.codes} saved={saved} onSavedChange={setSaved} onDone={() => { setCodes(null); setView('signin'); }} />;
  } else if (current === 'signin') {
    body = (
      <SignInAgainPanel title="Multi-factor authentication is on">
        <p className="text-muted">Your authenticator factor is enabled and your recovery codes are saved.</p>
      </SignInAgainPanel>
    );
  } else if (current === 'rotated' && codes) {
    body = (
      <RecoveryCodesPanel
        title="Your new recovery codes"
        codes={codes.codes}
        saved={saved}
        onSavedChange={setSaved}
        doneLabel={MFA_COPY.rotateDone}
        onDone={() => { setCodes(null); setView('already'); }}
      />
    );
  } else {
    // `already`: a factor exists. Sign in again to get the permissions; rotation of the recovery codes.
    body = (
      <>
        <SignInAgainPanel title={MFA_COPY.alreadyTitle}>
          <p className="text-muted">{MFA_COPY.alreadyBody}</p>
        </SignInAgainPanel>
        <Card title={MFA_COPY.rotateTitle}>
          <p className="text-muted">{MFA_COPY.rotateBody}</p>
          <Problem problem={problem} />
          <div className="inline">
            <Button pending={rotate.isPending} pendingLabel={MFA_COPY.rotating} onClick={() => { setProblem(null); setConfirmRotate(true); }}>{MFA_COPY.rotateButton}</Button>
          </div>
        </Card>
      </>
    );
  }

  return (
    <div className="stack">
      {body}
      <ConfirmDialog
        open={confirmRotate}
        title={MFA_COPY.rotateConfirmTitle}
        confirmLabel={MFA_COPY.rotateConfirmLabel}
        pendingLabel={MFA_COPY.rotating}
        tone="primary"
        onConfirm={replaceCodes}
        onCancel={() => setConfirmRotate(false)}
      >
        {MFA_COPY.rotateConfirmBody}
      </ConfirmDialog>
      <UnsavedChangesPrompt blocker={blocker} title="Leave without saving the recovery codes?">
        The recovery codes cannot be shown again. If you leave now, they are lost; you can replace them later from this page.
      </UnsavedChangesPrompt>
    </div>
  );
}
