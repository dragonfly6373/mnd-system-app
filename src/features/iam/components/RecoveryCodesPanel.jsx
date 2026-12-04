import { useState } from 'react';
import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { Checkbox } from '@common/components/ui/Field.jsx';
import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { MFA_COPY } from '../utils/mfa-copy.js';
import { recoveryCodesText } from '../utils/mfa-flow.js';

/** Starts a client-side download of `text` as a file; the object URL is released at once. Nothing is stored. */
function downloadText(text, fileName) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Recovery codes, shown once. The caller holds `codes` in component state only. Copy and download are client-side; the
 * "I have saved them" box must be ticked before `onDone` can run (the codes cannot be read again).
 */
export function RecoveryCodesPanel({ codes, onDone, doneLabel = MFA_COPY.continue, title = MFA_COPY.codesTitle, saved, onSavedChange }) {
  const { notify } = useNotify();
  const [localSaved, setLocalSaved] = useState(false);
  const isSaved = saved ?? localSaved;
  const setSaved = onSavedChange ?? setLocalSaved;
  const text = recoveryCodesText(codes);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      notify({ tone: 'success', title: MFA_COPY.copied });
    } catch {
      notify({ tone: 'warning', title: MFA_COPY.copyFailed });
    }
  };

  return (
    <Card title={title}>
      <Alert tone="warning">{MFA_COPY.codesWarning}</Alert>
      <ul className="stack" aria-label="Recovery codes">
        {codes.map((code) => <li key={code}><code className="text-mono">{code}</code></li>)}
      </ul>
      <div className="inline">
        <Button icon="content-copy" onClick={copy}>{MFA_COPY.copyCodes}</Button>
        <Button icon="download" onClick={() => downloadText(text, MFA_COPY.codes.fileName)}>{MFA_COPY.downloadCodes}</Button>
      </div>
      <Checkbox label={MFA_COPY.savedCheckbox} checked={isSaved} onChange={(event) => setSaved(event.target.checked)} />
      <div className="inline">
        <Button variant="primary" disabled={!isSaved} onClick={onDone}>{doneLabel}</Button>
      </div>
    </Card>
  );
}
