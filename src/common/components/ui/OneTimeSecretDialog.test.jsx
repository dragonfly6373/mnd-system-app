import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  afterEach(cleanup);
  it('needs the explicit confirmation to close, and the value is gone from the DOM after', () => {
    render(<Host />);
    expect(screen.getByDisplayValue('s3cr3t-value')).toBeTruthy();
    const done = screen.getByRole('button', { name: 'Done' });
    expect(done.disabled).toBe(true);
    fireEvent.keyDown(screen.getByRole('dialog', { hidden: true }), { key: 'Escape' });
    expect(screen.getByDisplayValue('s3cr3t-value')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('I have stored it in a safe place'));
    expect(done.disabled).toBe(false);
    fireEvent.click(done);
    expect(screen.queryByDisplayValue('s3cr3t-value')).toBeNull();
    expect(document.body.innerHTML).not.toContain('s3cr3t-value');
    expect(screen.getByText('secret held: no')).toBeTruthy();
  });

  it('the icon button copies the secret, shows the check icon and confirms with a toast', async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<Host />);
    const copy = screen.getByRole('button', { name: 'Copy client secret' });
    expect(copy.querySelector('.mdi-content-copy')).toBeTruthy();
    await act(async () => { fireEvent.click(copy); });
    expect(await screen.findAllByText('Copied')).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith('s3cr3t-value');
    expect(copy.querySelector('.mdi-check')).toBeTruthy();
  });

  it('a clipboard failure warns and selects the text instead of throwing', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    render(<Host />);
    const input = screen.getByLabelText('Client secret');
    const select = vi.spyOn(input, 'select');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy client secret' })); });
    expect(await screen.findByText('Could not copy')).toBeTruthy();
    expect(select).toHaveBeenCalled();
  });

  it('has no footer Copy text button, only the icon button and Done', () => {
    render(<Host />);
    expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
    expect(screen.getByLabelText('Client secret').readOnly).toBe(true);
  });
});
