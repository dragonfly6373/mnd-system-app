import { useRef, useState } from 'react';
import { OneTimeSecretDialog } from '@common/components/ui/OneTimeSecretDialog.jsx';
import { MiniAppClientForm, RotateSecretForm, ServiceClientForm } from '../components/ClientForms.jsx';
import { useClientMutations } from '../hooks/useClientMutations.js';
import { COPY } from '../utils/clients-copy.js';

/**
 * Machine and Mini App client provisioning (SYS-022). The client secret is held in this component's state only, shown in
 * the one-time dialog and dropped when the person confirms they stored it: never in a cache, storage, URL or log.
 */
export function ClientsPage() {
  const [secret, setSecret] = useState(null); // { clientId, secret }
  const { registerService, registerMiniApp, rotate } = useClientMutations({ onSecret: setSecret });
  // TanStack reports `isPending` one tick late, so a fast double click needs its own guard (one proof per intent).
  const busy = useRef(false);
  const once = (mutation, variables, options) => {
    if (busy.current) return;
    busy.current = true;
    mutation.mutate(variables, { ...options, onSettled: () => { busy.current = false; } });
  };

  return (
    <div className="stack">
      <p className="text-muted">{COPY.intro}</p>
      <ServiceClientForm mutation={registerService} once={once} />
      <MiniAppClientForm mutation={registerMiniApp} once={once} />
      <RotateSecretForm mutation={rotate} once={once} />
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
