import { useState } from 'react';
import { Alert } from '@common/components/ui/Alert.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { TextArea } from '@common/components/ui/Field.jsx';

/** DEV-ONLY-ACCESS-TOKEN-FORM. Reached only through `import.meta.env.DEV`; absent from production builds. */
export default function DevTokenForm({ onSubmit }) {
  const [token, setToken] = useState('');
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (token.trim()) onSubmit(token);
      }}
    >
      <Alert tone="warning" title="Development sign-in." role="note">
        No identity provider is configured, so paste an access token issued by the backend's configured issuer. Production builds never show this form.
      </Alert>
      <TextArea label="Access token" className="text-mono" rows={4} value={token} onChange={(e) => setToken(e.target.value)} required spellCheck={false} autoComplete="off" />
      <div className="inline">
        <Button type="submit" variant="primary" disabled={!token.trim()}>Sign in with token</Button>
      </div>
    </form>
  );
}
