import { useState } from 'react';
import { Alert } from '@common/components/ui/Alert.jsx';
import { Badge } from '@common/components/ui/Badge.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { ConfirmDialog } from '@common/components/ui/ConfirmDialog.jsx';
import { TextArea } from '@common/components/ui/Field.jsx';
import { FormActions } from '@common/components/ui/FormActions.jsx';
import { FormErrorSummary } from '@common/components/ui/FormErrorSummary.jsx';
import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';
import { formatDate, UI_LOCALE } from '@common/utils/format.js';
import { useSystemDefaultMutations } from '../hooks/useUiDefaults.js';
import { formatConfiguration, parseConfiguration, TargetKind } from '../utils/ui-defaults.js';

const SOURCE = {
  system: { tone: 'info', label: 'System default' },
  user: { tone: 'warning', label: 'Your own saved configuration' },
  none: { tone: 'neutral', label: 'Nothing stored' },
};

const describeTarget = (target) =>
  target.kind === TargetKind.LAYOUT ? `layout zone "${target.key}"` : `view "${target.name || 'default'}" of "${target.key}"`;

/**
 * The editor for one loaded target. Mounted with the answer of the read (`view`), and again for every new read, so the
 * text always starts from what the server returned. Writes are confirmed by the server before anything is claimed.
 */
export function DefaultEditor({ target, view }) {
  const { notify } = useNotify();
  const { save, remove } = useSystemDefaultMutations(target);
  const [text, setText] = useState(() => formatConfiguration(view.configuration));
  const [problem, setProblem] = useState(null);
  const [confirm, setConfirm] = useState(null); // 'save' | 'remove' | null
  const what = describeTarget(target);
  const source = SOURCE[view.source] ?? SOURCE.none;

  const askToSave = () => {
    const parsed = parseConfiguration(text);
    if (parsed.error) {
      setProblem(parsed.error);
      return;
    }
    setProblem(null);
    setConfirm('save');
  };

  const doSave = () => {
    const parsed = parseConfiguration(text);
    if (parsed.error) return;
    save.mutate(parsed.value, {
      onSuccess: () => {
        setConfirm(null);
        notify({ title: 'System default saved', body: `The default for ${what} is stored.`, tone: 'success' });
      },
      onError: () => setConfirm(null),
    });
  };
  const doRemove = () =>
    remove.mutate(undefined, {
      onSuccess: () => {
        setConfirm(null);
        notify({ title: 'System default removed', body: `${what} has no system default now.`, tone: 'success' });
      },
      onError: () => setConfirm(null),
    });

  const error = save.error ?? remove.error;
  return (
    <Card title={`Configuration for ${what}`} level={2}>
      <p className="inline">
        <Badge tone={source.tone}>{source.label}</Badge>
        {view.updatedAt && <span className="text-small text-muted">Updated {formatDate(view.updatedAt, { locale: UI_LOCALE, timeStyle: 'short' })}</span>}
      </p>
      {view.source === 'user' && (
        <Alert tone="warning">
          The server returned your own saved configuration, not the system default. A system default may exist and cannot be read here while you have your own; saving replaces it.
        </Alert>
      )}
      {view.source === 'none' && <p className="text-muted">No configuration is stored for this name. Paste one below to create the system default.</p>}
      <FormErrorSummary error={error} />
      {error && !['validation', 'unprocessable', 'conflict'].includes(error.kind) && <ErrorState error={error} />}
      <TextArea
        label="Configuration (JSON object)"
        help="One JSON object, at most 64 KB. It is applied to everyone who has no configuration of their own."
        rows={14}
        spellCheck={false}
        className="text-mono"
        value={text}
        onChange={(event) => { setText(event.target.value); setProblem(null); }}
        error={problem}
      />
      <FormActions>
        <Button variant="primary" onClick={askToSave} pending={save.isPending} pendingLabel="Saving…">Save as system default</Button>
        <Button variant="danger" onClick={() => setConfirm('remove')} pending={remove.isPending} pendingLabel="Removing…">Remove system default</Button>
      </FormActions>

      <ConfirmDialog
        open={confirm === 'save'}
        title="Save as system default?"
        tone="primary"
        confirmLabel="Save as system default"
        pendingLabel="Saving…"
        pending={save.isPending}
        onConfirm={doSave}
        onCancel={() => setConfirm(null)}
      >
        <p>This becomes the default for {what} for every person who has no saved configuration of their own. The change is recorded in the audit log.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'remove'}
        title="Remove the system default?"
        confirmLabel="Remove system default"
        pendingLabel="Removing…"
        pending={remove.isPending}
        onConfirm={doRemove}
        onCancel={() => setConfirm(null)}
      >
        <p>People without a configuration of their own go back to the built-in layout for {what}. Their own saved configurations are not touched.</p>
      </ConfirmDialog>
    </Card>
  );
}
