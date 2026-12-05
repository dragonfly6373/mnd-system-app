import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { OneTimeSecretDialog } from '@common/components/ui/OneTimeSecretDialog.jsx';
import { Tabs } from '@common/components/ui/Tabs.jsx';
import { MiniAppClientForm, RotateSecretForm, ServiceClientForm } from '../components/ClientForms.jsx';
import { useClientMutations } from '../hooks/useClientMutations.js';
import { COPY } from '../utils/clients-copy.js';

const TAB_IDS = ['service', 'mini-app', 'rotate'];
const DEFAULT_TAB = 'service';

/**
 * Machine and Mini App client provisioning (SYS-022). The client secret is held in this component's state only, shown in
 * the one-time dialog and dropped when the person confirms they stored it: never in a cache, storage, URL or log.
 * The three forms are left-side vertical tabs (SYS-026); the selected tab lives in `?tab=` so a link opens it.
 */
export function ClientsPage() {
  const [secret, setSecret] = useState(null); // { clientId, secret }
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const selected = TAB_IDS.includes(requested) ? requested : DEFAULT_TAB;
  const { registerService, registerMiniApp, rotate } = useClientMutations({ onSecret: setSecret });
  // TanStack reports `isPending` one tick late, so a fast double click needs its own guard (one proof per intent).
  const busy = useRef(false);
  const once = (mutation, variables, options) => {
    if (busy.current) return;
    busy.current = true;
    mutation.mutate(variables, { ...options, onSettled: () => { busy.current = false; } });
  };
  // Replace, not push: switching tabs should not fill the history; other query keys are kept.
  const select = (id) => setParams((now) => { const next = new URLSearchParams(now); next.set('tab', id); return next; }, { replace: true });

  const tabs = [
    { id: 'service', label: 'Register a service client', panel: <ServiceClientForm mutation={registerService} once={once} /> },
    { id: 'mini-app', label: 'Register a Mini App client', panel: <MiniAppClientForm mutation={registerMiniApp} once={once} /> },
    { id: 'rotate', label: 'Rotate a client secret', panel: <RotateSecretForm mutation={rotate} once={once} /> },
  ];

  return (
    <div className="stack">
      <p className="text-muted">{COPY.intro}</p>
      <Tabs label="Client provisioning" orientation="vertical" tabs={tabs} selected={selected} onSelect={select} />
      {secret && (
        <OneTimeSecretDialog
          title="Copy the client secret now"
          label={`Client secret of ${secret.clientId}`}
          secret={secret.secret}
          onConfirm={() => setSecret(null)}
        />
      )}
    </div>
  );
}
