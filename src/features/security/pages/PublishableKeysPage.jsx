import { useState } from 'react';
import { KeysPanel } from '../components/KeysPanel.jsx';
import { StorePicker } from '../components/StorePicker.jsx';
import { COPY } from '../utils/publishable-keys-copy.js';

/** Cross-store publishable keys (SYS-019). The store is chosen with the searchable picker (SR-08); the backend checks the grant. */
export function PublishableKeysPage() {
  const [store, setStore] = useState(null);
  return (
    <div className="stack">
      <p className="text-muted">{COPY.intro}</p>
      <StorePicker selected={store} onSelect={setStore} />
      {store && <KeysPanel key={store.id} storeId={store.id} />}
    </div>
  );
}
