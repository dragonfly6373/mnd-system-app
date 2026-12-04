import { useRef, useState } from 'react';
import { Badge } from '@common/components/ui/Badge.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { ConfirmDialog } from '@common/components/ui/ConfirmDialog.jsx';
import { DataTable } from '@common/components/ui/DataTable.jsx';
import { TextInput } from '@common/components/ui/Field.jsx';
import { OneTimeSecretDialog } from '@common/components/ui/OneTimeSecretDialog.jsx';
import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { formatDate, UI_LOCALE } from '@common/utils/format.js';
import { usePublishableKeyMutations, usePublishableKeys } from '../hooks/usePublishableKeys.js';
import { parseChannelIds, validateTitle } from '../utils/publishable-keys.js';
import { ChannelsDialog } from './ChannelsDialog.jsx';
import { WriteProblem } from './WriteProblem.jsx';

const when = (value) => (value ? formatDate(value, { locale: UI_LOCALE, timeStyle: 'short' }) : 'Never');

/**
 * The keys of one store: list, create (confirm, step-up, one-time token), link or unlink channels, revoke.
 * The token is held in this component's state only and dropped when the person confirms they stored it.
 */
export function KeysPanel({ storeId }) {
  const { notify } = useNotify();
  const list = usePublishableKeys(storeId);
  const [secret, setSecret] = useState(null);
  const { create, update, revoke } = usePublishableKeyMutations(storeId, { onToken: setSecret });
  const [title, setTitle] = useState('');
  const [channels, setChannels] = useState('');
  const [errors, setErrors] = useState({});
  const [confirmCreate, setConfirmCreate] = useState(null); // { title, salesChannelIds }
  const [editing, setEditing] = useState(null);
  const [revoking, setRevoking] = useState(null);
  // TanStack reports `isPending` one tick late, so a fast double click needs its own guard.
  const busy = useRef(false);
  const once = (mutation, variables, options) => {
    if (busy.current) return;
    busy.current = true;
    mutation.mutate(variables, { ...options, onSettled: () => { busy.current = false; } });
  };

  const askToCreate = (event) => {
    event.preventDefault();
    const parsed = parseChannelIds(channels);
    const next = { title: validateTitle(title), channels: parsed.error ?? null };
    setErrors(next);
    if (next.title || next.channels) return;
    create.reset();
    setConfirmCreate({ title: title.trim(), salesChannelIds: parsed.ids });
  };
  const doCreate = () => {
    once(create, confirmCreate, {
      onSuccess: () => { setConfirmCreate(null); setTitle(''); setChannels(''); },
    });
  };
  const doRevoke = () => {
    once(revoke, revoking.id, {
      onSuccess: () => { notify({ title: 'Key revoked', body: `${revoking.redacted} no longer works.`, tone: 'success' }); setRevoking(null); },
    });
  };

  const columns = [
    { id: 'redacted', header: 'Key', rowHeader: true, cell: (row) => <code className="text-mono">{row.redacted}</code> },
    { id: 'title', header: 'Title', cell: (row) => row.title },
    { id: 'status', header: 'Status', cell: (row) => (row.revokedAt ? <Badge tone="danger">Revoked</Badge> : <Badge tone="success">Active</Badge>) },
    { id: 'channels', header: 'Sales channels', cell: (row) => (row.salesChannelIds.length ? row.salesChannelIds.join(', ') : 'None') },
    { id: 'createdAt', header: 'Created', cell: (row) => when(row.createdAt) },
    { id: 'lastUsedAt', header: 'Last used', cell: (row) => when(row.lastUsedAt) },
    {
      id: 'actions',
      header: 'Actions',
      cell: (row) => (
        <span className="inline">
          <Button aria-label={`Change channels of ${row.redacted}`} onClick={() => { update.reset(); setEditing(row); }}>Channels</Button>
          {!row.revokedAt && <Button variant="danger" aria-label={`Revoke ${row.redacted}`} onClick={() => { revoke.reset(); setRevoking(row); }}>Revoke</Button>}
        </span>
      ),
    },
  ];

  return (
    <>
      <Card title="Create a key" level={2}>
        <form className="stack" onSubmit={askToCreate} noValidate>
          <TextInput label="Key title" help="Names the storefront or use, at most 255 characters." value={title} onChange={(event) => setTitle(event.target.value)} error={errors.title} required autoComplete="off" />
          <TextInput label="Sales channel IDs" help="Optional. Separate with commas, at most 20." value={channels} onChange={(event) => setChannels(event.target.value)} error={errors.channels} autoComplete="off" spellCheck={false} />
          <div><Button type="submit" variant="primary">Create key</Button></div>
        </form>
      </Card>

      <DataTable
        caption={`Publishable keys of store ${storeId}`}
        columns={columns}
        rows={list.data ?? []}
        getRowLabel={(row) => row.redacted}
        loading={list.isPending}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="This store has no publishable keys."
      />

      <ConfirmDialog
        open={Boolean(confirmCreate)}
        title="Create a publishable key?"
        tone="primary"
        confirmLabel="Create key"
        pendingLabel="Creating…"
        pending={create.isPending}
        onConfirm={doCreate}
        onCancel={() => setConfirmCreate(null)}
      >
        <div className="stack">
          <p>A new key titled "{confirmCreate?.title}" is created for store {storeId}. You will be asked to verify your identity, and the key is shown once.</p>
          <WriteProblem error={create.error} />
        </div>
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(revoking)}
        title="Revoke this key?"
        confirmLabel="Revoke key"
        pendingLabel="Revoking…"
        pending={revoke.isPending}
        onConfirm={doRevoke}
        onCancel={() => setRevoking(null)}
      >
        <div className="stack">
          <p>{revoking?.redacted} stops working for every storefront that uses it. This cannot be undone.</p>
          <WriteProblem error={revoke.error} />
        </div>
      </ConfirmDialog>
      {editing && <ChannelsDialog keyRow={editing} mutation={update} once={once} onClose={() => setEditing(null)} />}
      {secret && (
        <OneTimeSecretDialog title="Copy the publishable key now" label={`${secret.title} (${secret.redacted})`} secret={secret.token} onConfirm={() => setSecret(null)} />
      )}
    </>
  );
}
