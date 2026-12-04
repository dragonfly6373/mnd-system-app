import { useState } from 'react';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { Checkbox, TextInput } from '@common/components/ui/Field.jsx';
import { ConfirmDialog } from '@common/components/ui/ConfirmDialog.jsx';
import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { COPY } from '../utils/clients-copy.js';
import { GRANTABLE_SCOPES, orderScopes, validateClientId, validateScopes } from '../utils/clients.js';
import { ClientProblem } from './ClientProblem.jsx';

/** Register a service client: confirm, step-up, then the secret in the one-time dialog (held by the page). */
export function ServiceClientForm({ mutation, once }) {
  const [clientId, setClientId] = useState('');
  const [chosen, setChosen] = useState([]);
  const [errors, setErrors] = useState({});
  const [confirm, setConfirm] = useState(null); // { clientId, scopes }

  const toggle = (value, on) => setChosen((now) => (on ? [...now, value] : now.filter((item) => item !== value)));
  const ask = (event) => {
    event.preventDefault();
    const next = { clientId: validateClientId(clientId), scopes: validateScopes(chosen) };
    setErrors(next);
    if (next.clientId || next.scopes) return;
    mutation.reset();
    setConfirm({ clientId: clientId.trim(), scopes: orderScopes(chosen) });
  };
  const run = () => once(mutation, confirm, { onSuccess: () => { setConfirm(null); setClientId(''); setChosen([]); } });

  return (
    <Card title="Register a service client" level={2}>
      <form className="stack" onSubmit={ask} noValidate>
        <TextInput label="Service client ID" help={COPY.idHelp} value={clientId} onChange={(event) => setClientId(event.target.value)} error={errors.clientId} required autoComplete="off" spellCheck={false} />
        <fieldset className="stack" aria-invalid={errors.scopes ? true : undefined}>
          <legend>Scopes the service may use</legend>
          {GRANTABLE_SCOPES.map((scope) => (
            <Checkbox key={scope.value} label={scope.label} help={`${scope.value}: ${scope.help}`} checked={chosen.includes(scope.value)} onChange={(event) => toggle(scope.value, event.target.checked)} />
          ))}
          {errors.scopes && <p className="field-error" role="alert">{errors.scopes}</p>}
        </fieldset>
        <div><Button type="submit" variant="primary">Register service client</Button></div>
      </form>
      <ConfirmDialog
        open={Boolean(confirm)}
        title="Register this service client?"
        tone="primary"
        confirmLabel="Register client"
        pendingLabel="Registering…"
        pending={mutation.isPending}
        onConfirm={run}
        onCancel={() => setConfirm(null)}
      >
        <div className="stack">
          <p>Client "{confirm?.clientId}" is registered with {confirm?.scopes.length} scope(s): {confirm?.scopes.join(', ')}. You will be asked to verify your identity, and its secret is shown once.</p>
          <ClientProblem error={mutation.error} />
        </div>
      </ConfirmDialog>
    </Card>
  );
}

/** Register a Mini App client: public, so no secret and nothing to hold. */
export function MiniAppClientForm({ mutation, once }) {
  const { notify } = useNotify();
  const [clientId, setClientId] = useState('');
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const ask = (event) => {
    event.preventDefault();
    const problem = validateClientId(clientId);
    setError(problem);
    if (problem) return;
    mutation.reset();
    setConfirm({ clientId: clientId.trim() });
  };
  const run = () => once(mutation, confirm, {
    onSuccess: () => {
      notify({ title: 'Mini App client registered', body: `${confirm.clientId} can now sign in. It has no secret.`, tone: 'success' });
      setConfirm(null);
      setClientId('');
    },
  });

  return (
    <Card title="Register a Mini App client" level={2}>
      <form className="stack" onSubmit={ask} noValidate>
        <TextInput label="Mini App client ID" help={`${COPY.idHelp} A Mini App client is public and has no secret.`} value={clientId} onChange={(event) => setClientId(event.target.value)} error={error} required autoComplete="off" spellCheck={false} />
        <div><Button type="submit" variant="primary">Register Mini App client</Button></div>
      </form>
      <ConfirmDialog
        open={Boolean(confirm)}
        title="Register this Mini App client?"
        tone="primary"
        confirmLabel="Register client"
        pendingLabel="Registering…"
        pending={mutation.isPending}
        onConfirm={run}
        onCancel={() => setConfirm(null)}
      >
        <div className="stack">
          <p>Mini App client "{confirm?.clientId}" is registered. An ID cannot be changed afterwards. You will be asked to verify your identity.</p>
          <ClientProblem error={mutation.error} />
        </div>
      </ConfirmDialog>
    </Card>
  );
}

/** Rotate the secret of a service client: the old secret stops working, the new one is shown once. */
export function RotateSecretForm({ mutation, once }) {
  const [clientId, setClientId] = useState('');
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const ask = (event) => {
    event.preventDefault();
    const problem = validateClientId(clientId);
    setError(problem);
    if (problem) return;
    mutation.reset();
    setConfirm(clientId.trim());
  };
  const run = () => once(mutation, confirm, { onSuccess: () => { setConfirm(null); setClientId(''); } });

  return (
    <Card title="Rotate a client secret" level={2}>
      <form className="stack" onSubmit={ask} noValidate>
        <TextInput label="Client ID to rotate" help="The ID of a service client. Rotation replaces its secret." value={clientId} onChange={(event) => setClientId(event.target.value)} error={error} required autoComplete="off" spellCheck={false} />
        <div><Button type="submit" variant="danger">Rotate secret</Button></div>
      </form>
      <ConfirmDialog
        open={Boolean(confirm)}
        title="Rotate this client secret?"
        confirmLabel="Rotate secret"
        pendingLabel="Rotating…"
        pending={mutation.isPending}
        onConfirm={run}
        onCancel={() => setConfirm(null)}
      >
        <div className="stack">
          <p>The current secret of "{confirm}" stops working at once, so the service that uses it is locked out until it gets the new one. You will be asked to verify your identity, and the new secret is shown once.</p>
          <ClientProblem error={mutation.error} rotating />
        </div>
      </ConfirmDialog>
    </Card>
  );
}
