import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { NotificationProvider } from '../notifications/NotificationProvider.jsx';
import { OneTimeSecretDialog } from './OneTimeSecretDialog.jsx';

function Host() {
  const [secret, setSecret] = useState('s3cr3t-value');
  return (
    <NotificationProvider>
      <p>secret held: {secret ? 'yes' : 'no'}</p>
      {secret && <OneTimeSecretDialog secret={secret} label="Client secret" onConfirm={() => setSecret(null)} />}
    </NotificationProvider>
  );
}

describe('OneTimeSecretDialog', () => {
  it('needs the explicit confirmation to close, and the value is gone from the DOM after', () => {
    render(<Host />);
    expect(screen.getByText('s3cr3t-value')).toBeTruthy();
    const done = screen.getByRole('button', { name: 'Done' });
    expect(done.disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole('dialog', { hidden: true }), { key: 'Escape' });
    expect(screen.getByText('s3cr3t-value')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('I have stored it in a safe place'));
    expect(done.disabled).toBe(false);
    fireEvent.click(done);
    expect(screen.queryByText('s3cr3t-value')).toBeNull();
    expect(document.body.innerHTML).not.toContain('s3cr3t-value');
    expect(screen.getByText('secret held: no')).toBeTruthy();
  });
});
