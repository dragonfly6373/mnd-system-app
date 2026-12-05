import { useState } from 'react';
import { Alert } from './Alert.jsx';
import { Button } from './Button.jsx';
import { CopyableSecretField } from './CopyableSecretField.jsx';
import { Checkbox } from './Field.jsx';
import { Dialog } from './Dialog.jsx';

/**
 * Shows a secret the backend returns once (a key, a client secret, recovery codes). The caller holds the value in
 * component state only (never a query cache or storage) and clears it in `onConfirm`; this dialog renders nothing once
 * closed. It cannot be dismissed by Escape, the backdrop or a close button: the person must confirm they stored it.
 * The secret sits in a read-only input with an icon-only copy button (`CopyableSecretField`, SYS-025).
 */
export function OneTimeSecretDialog({ title = 'Copy this secret now', label = 'Secret', secret, onConfirm }) {
  const [stored, setStored] = useState(false);

  return (
    <Dialog
      open
      title={title}
      showCloseButton={false}
      onClose={() => {}}
      actions={<Button variant="primary" disabled={!stored} onClick={onConfirm}>Done</Button>}
    >
      <div className="stack">
        <Alert tone="warning" title="This value is shown once.">It will not be shown again and cannot be read back. If you lose it, the operation must be repeated to get a new one.</Alert>
        <div className="stack">
          <span className="text-small text-muted" aria-hidden="true">{label}</span>
          <CopyableSecretField value={secret} label={label} />
        </div>
        <Checkbox label="I have stored it in a safe place" checked={stored} onChange={(event) => setStored(event.target.checked)} />
      </div>
    </Dialog>
  );
}
