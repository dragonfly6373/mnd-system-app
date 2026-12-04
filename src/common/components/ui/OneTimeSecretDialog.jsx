import { useState } from 'react';
import { Alert } from './Alert.jsx';
import { Button } from './Button.jsx';
import { Checkbox } from './Field.jsx';
import { Dialog } from './Dialog.jsx';
import { useNotify } from '../notifications/NotificationProvider.jsx';

/**
 * Shows a secret the backend returns once (a key, a client secret, recovery codes). The caller holds the value in
 * component state only (never a query cache or storage) and clears it in `onConfirm`; this dialog renders nothing once
 * closed. It cannot be dismissed by Escape, the backdrop or a close button: the person must confirm they stored it.
 */
export function OneTimeSecretDialog({ title = 'Copy this secret now', label = 'Secret', secret, onConfirm }) {
  const { notify } = useNotify();
  const [stored, setStored] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      notify({ tone: 'success', title: 'Copied' });
    } catch {
      notify({ tone: 'warning', title: 'Could not copy', body: 'Select the value and copy it by hand.' });
    }
  };

  return (
    <Dialog
      open
      title={title}
      showCloseButton={false}
      onClose={() => {}}
      actions={
        <>
          <Button onClick={copy}>Copy</Button>
          <Button variant="primary" disabled={!stored} onClick={onConfirm}>Done</Button>
        </>
      }
    >
      <div className="stack">
        <Alert tone="warning" title="This value is shown once.">It will not be shown again and cannot be read back. If you lose it, the operation must be repeated to get a new one.</Alert>
        <p><span className="text-small text-muted">{label}</span><br /><code className="text-mono">{secret}</code></p>
        <Checkbox label="I have stored it in a safe place" checked={stored} onChange={(event) => setStored(event.target.checked)} />
      </div>
    </Dialog>
  );
}
