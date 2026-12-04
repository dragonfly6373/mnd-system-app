import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

  it("Copy writes the secret to the clipboard and confirms with a toast (SYS-045 follow-up)", async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Copied")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith("s3cr3t-value");
  });

  it("Copy explains a clipboard failure instead of throwing", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) }, configurable: true });
    render(<Host />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Could not copy")).toBeTruthy();
  });
});
