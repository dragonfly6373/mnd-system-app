import { useState } from 'react';
import { Button } from '@common/components/ui/Button.jsx';
import { TextInput } from '@common/components/ui/Field.jsx';
import { KeysPanel } from '../components/KeysPanel.jsx';
import { validateStoreId } from '../utils/publishable-keys.js';
import { COPY } from '../utils/publishable-keys-copy.js';

/** Cross-store publishable keys (SYS-019). The store is typed (SR-08 would add a picker); the backend checks the grant. */
export function PublishableKeysPage() {
  const [storeId, setStoreId] = useState('');
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(null);

  const submit = (event) => {
    event.preventDefault();
    const problem = validateStoreId(storeId);
    setError(problem);
    if (!problem) setLoaded(storeId.trim());
  };

  return (
    <div className="stack">
      <p className="text-muted">{COPY.intro}</p>
      <form className="stack" onSubmit={submit} noValidate>
        <TextInput label="Store ID" value={storeId} onChange={(event) => setStoreId(event.target.value)} error={error} required autoComplete="off" spellCheck={false} />
        <div><Button type="submit" variant="primary">Load keys</Button></div>
      </form>
      {loaded && <KeysPanel key={loaded} storeId={loaded} />}
    </div>
  );
}
