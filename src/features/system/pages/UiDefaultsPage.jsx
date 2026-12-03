import { useState } from 'react';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { RadioGroup, TextInput } from '@common/components/ui/Field.jsx';
import { DefaultEditor } from '../components/DefaultEditor.jsx';
import { useEffectiveConfiguration } from '../hooks/useUiDefaults.js';
import { TargetKind, validateKey, validateViewName } from '../utils/ui-defaults.js';

const KINDS = [
  { value: TargetKind.LAYOUT, label: 'Layout (page arrangement)' },
  { value: TargetKind.VIEW, label: 'View (a list or table)' },
];

/**
 * System default layouts and views (SYS-016). No route lists which zones or entities have a default (SR-07), so the
 * person types the name, then reads what the server returns for it and edits or removes the system default.
 */
export function UiDefaultsPage() {
  const [kind, setKind] = useState(TargetKind.LAYOUT);
  const [key, setKey] = useState('');
  const [viewName, setViewName] = useState('');
  const [errors, setErrors] = useState({});
  const [target, setTarget] = useState(null);
  const query = useEffectiveConfiguration(target);

  const keyLabel = kind === TargetKind.LAYOUT ? 'zone' : 'entity';
  const submit = (event) => {
    event.preventDefault();
    const next = {
      key: validateKey(key, keyLabel),
      viewName: kind === TargetKind.VIEW ? validateViewName(viewName) : null,
    };
    setErrors(next);
    if (next.key || next.viewName) return;
    const wanted = { kind, key: key.trim(), name: kind === TargetKind.VIEW ? viewName.trim() : '' };
    const same = target && target.kind === wanted.kind && target.key === wanted.key && target.name === wanted.name;
    if (same) query.refetch();
    else setTarget(wanted);
  };

  return (
    <div className="stack">
      <p className="text-muted">
        A system default is what a person sees until they save their own configuration. Enter the name the screen uses, then load it.
        The list of existing defaults is not available yet (SR-07), so names are typed.
      </p>
      <form className="stack" onSubmit={submit} noValidate>
        <RadioGroup legend="What kind of default" name="kind" options={KINDS} value={kind} onChange={(value) => { setKind(value); setErrors({}); }} />
        <TextInput label={kind === TargetKind.LAYOUT ? 'Zone' : 'Entity'} value={key} onChange={(event) => setKey(event.target.value)} error={errors.key} required autoComplete="off" spellCheck={false} />
        {kind === TargetKind.VIEW && (
          <TextInput label="View name" help="Leave empty for the default view." value={viewName} onChange={(event) => setViewName(event.target.value)} error={errors.viewName} autoComplete="off" spellCheck={false} />
        )}
        <div><Button type="submit" variant="primary" pending={Boolean(target) && query.isFetching} pendingLabel="Loading…">Load</Button></div>
      </form>

      {target && query.isPending && <LoadingState label="Loading the configuration…" />}
      {target && query.isError && <ErrorState error={query.error} onRetry={() => query.refetch()} />}
      {target && query.data && <DefaultEditor key={query.dataUpdatedAt} target={target} view={query.data} />}
    </div>
  );
}
