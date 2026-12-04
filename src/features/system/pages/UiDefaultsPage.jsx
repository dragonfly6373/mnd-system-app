import { useState } from 'react';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { DataTable } from '@common/components/ui/DataTable.jsx';
import { RadioGroup, TextInput } from '@common/components/ui/Field.jsx';
import { DefaultEditor } from '../components/DefaultEditor.jsx';
import { formatDate, UI_LOCALE } from '@common/utils/format.js';
import { useEffectiveConfiguration, useSystemDefaultsList } from '../hooks/useUiDefaults.js';
import { TargetKind, validateKey, validateViewName } from '../utils/ui-defaults.js';

const KINDS = [
  { value: TargetKind.LAYOUT, label: 'Layout (page arrangement)' },
  { value: TargetKind.VIEW, label: 'View (a list or table)' },
];

const when = (value) => (value ? formatDate(value, { locale: UI_LOCALE, timeStyle: 'short' }) : '');

/**
 * System default layouts and views (SYS-016). The zones or entities that already have a system default are listed (SR-07)
 * and can be opened with one click; a name that has none yet is typed. Either way the person reads what the server
 * returns for it and edits or removes the system default.
 */
export function UiDefaultsPage() {
  const [kind, setKind] = useState(TargetKind.LAYOUT);
  const [key, setKey] = useState('');
  const [viewName, setViewName] = useState('');
  const [errors, setErrors] = useState({});
  const [target, setTarget] = useState(null);
  const query = useEffectiveConfiguration(target);
  const existing = useSystemDefaultsList(kind);

  const keyLabel = kind === TargetKind.LAYOUT ? 'zone' : 'entity';
  const submit = (event) => {
    event.preventDefault();
    const next = {
      key: validateKey(key, keyLabel, { reserved: true }),
      viewName: kind === TargetKind.VIEW ? validateViewName(viewName) : null,
    };
    setErrors(next);
    if (next.key || next.viewName) return;
    const wanted = { kind, key: key.trim(), name: kind === TargetKind.VIEW ? viewName.trim() : '' };
    const same = target && target.kind === wanted.kind && target.key === wanted.key && target.name === wanted.name;
    if (same) query.refetch();
    else setTarget(wanted);
  };

  const open = (row) => {
    setKey(row.key);
    setViewName(row.name ?? '');
    setErrors({});
    setTarget({ kind, key: row.key, name: kind === TargetKind.VIEW ? row.name : '' });
  };
  const columns = [
    { id: 'key', header: kind === TargetKind.LAYOUT ? 'Zone' : 'Entity', rowHeader: true, cell: (row) => <code className="text-mono">{row.key}</code> },
    ...(kind === TargetKind.VIEW ? [{ id: 'name', header: 'View name', cell: (row) => <code className="text-mono">{row.name}</code> }] : []),
    { id: 'updatedAt', header: 'Updated', cell: (row) => when(row.updatedAt) },
    {
      id: 'actions',
      header: 'Actions',
      cell: (row) => <Button aria-label={`Open ${row.key}${kind === TargetKind.VIEW ? ` ${row.name}` : ''}`} onClick={() => open(row)}>Open</Button>,
    },
  ];

  return (
    <div className="stack">
      <p className="text-muted">
        A system default is what a person sees until they save their own configuration. Pick an existing default from the list, or
        enter the name the screen uses (to create one) and load it.
      </p>
      <form className="stack" onSubmit={submit} noValidate>
        <RadioGroup legend="What kind of default" name="kind" options={KINDS} value={kind} onChange={(value) => { setKind(value); setErrors({}); }} />
        <TextInput label={kind === TargetKind.LAYOUT ? 'Zone' : 'Entity'} value={key} onChange={(event) => setKey(event.target.value)} error={errors.key} required autoComplete="off" spellCheck={false} />
        {kind === TargetKind.VIEW && (
          <TextInput label="View name" help="Leave empty for the default view." value={viewName} onChange={(event) => setViewName(event.target.value)} error={errors.viewName} autoComplete="off" spellCheck={false} />
        )}
        <div><Button type="submit" variant="primary" pending={Boolean(target) && query.isFetching} pendingLabel="Loading…">Load</Button></div>
      </form>

      <Card title={kind === TargetKind.LAYOUT ? 'Layouts with a system default' : 'Views with a system default'} level={2}>
        <DataTable
          caption={kind === TargetKind.LAYOUT ? 'System defaults by zone' : 'System defaults by entity and view name'}
          columns={columns}
          rows={existing.data ?? []}
          getRowId={(row) => `${row.key}\u0000${row.name ?? ''}`}
          getRowLabel={(row) => row.key}
          loading={existing.isPending}
          error={existing.error}
          onRetry={() => existing.refetch()}
          empty={kind === TargetKind.LAYOUT ? 'No zone has a system default yet.' : 'No view has a system default yet.'}
        />
      </Card>

      {target && query.isPending && <LoadingState label="Loading the configuration…" />}
      {target && query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      {target && query.data && <DefaultEditor key={query.dataUpdatedAt} target={target} view={query.data} />}
    </div>
  );
}
