import { useState } from 'react';
import { Button } from '@common/components/ui/Button.jsx';
import { Dialog } from '@common/components/ui/Dialog.jsx';
import { TextArea } from '@common/components/ui/Field.jsx';
import { parseChannelChange } from '../utils/publishable-keys.js';
import { COPY } from '../utils/publishable-keys-copy.js';
import { WriteProblem } from './WriteProblem.jsx';

/** Link or unlink sales channels of one key (typed IDs). A revoked key can only lose channels. Mounted while open. */
export function ChannelsDialog({ keyRow, mutation, once, onClose }) {
  const revoked = Boolean(keyRow.revokedAt);
  const [add, setAdd] = useState('');
  const [remove, setRemove] = useState('');
  const [problem, setProblem] = useState(null);

  const submit = (event) => {
    event.preventDefault();
    if (mutation.isPending) return;
    const change = parseChannelChange(revoked ? '' : add, remove);
    if (change.error) {
      setProblem(change.error);
      return;
    }
    setProblem(null);
    once(mutation, { keyId: keyRow.id, addSalesChannelIds: change.add, removeSalesChannelIds: change.remove }, { onSuccess: onClose });
  };

  return (
    <Dialog
      open
      title={`Sales channels of ${keyRow.redacted}`}
      showCloseButton={false}
      onClose={() => { if (!mutation.isPending) onClose(); }}
      actions={
        <>
          <Button type="submit" form="channels-form" variant="primary" pending={mutation.isPending} pendingLabel="Saving…">Save channel links</Button>
          <Button disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
        </>
      }
    >
      <form id="channels-form" className="stack" onSubmit={submit} noValidate>
        <p className="text-muted">Linked now: {keyRow.salesChannelIds.length ? keyRow.salesChannelIds.join(', ') : 'none'}.</p>
        {revoked && <p className="text-muted">{COPY.revokedUpdate}</p>}
        {!revoked && (
          <TextArea label="Channel IDs to add" help="Separate with commas or new lines. At most 20." rows={2} value={add} onChange={(event) => setAdd(event.target.value)} spellCheck={false} />
        )}
        <TextArea label="Channel IDs to remove" help="Separate with commas or new lines. At most 20." rows={2} value={remove} onChange={(event) => setRemove(event.target.value)} error={problem} spellCheck={false} />
        <WriteProblem error={mutation.error} />
      </form>
    </Dialog>
  );
}
