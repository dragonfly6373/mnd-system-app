import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationProvider } from '../notifications/NotificationProvider.jsx';
import { axeViolations } from '../../testing/a11y.js';
import { CopyableSecretField } from './CopyableSecretField.jsx';

const mount = (props) => render(<NotificationProvider><CopyableSecretField value="abcd efgh" label="Setup key" {...props} /></NotificationProvider>);
const setClipboard = (writeText) => Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

describe('CopyableSecretField', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it('shows the value in a read-only monospace input named by the label', () => {
    mount();
    const input = screen.getByLabelText('Setup key');
    expect(input.tagName).toBe('INPUT');
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('abcd efgh');
    expect(input.getAttribute('spellcheck')).toBe('false');
    expect(input.getAttribute('autocomplete')).toBe('off');
    expect(input.className).toContain('text-mono');
    const button = screen.getByRole('button', { name: 'Copy setup key' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.querySelector('.mdi-content-copy')).toBeTruthy();
    expect(button.textContent).toBe('');
  });

  it('copies copyValue, swaps to the check icon for about 2 s and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue();
    setClipboard(writeText);
    mount({ copyValue: 'abcdefgh' });
    const button = screen.getByRole('button', { name: 'Copy setup key' });
    await act(async () => { fireEvent.click(button); });
    expect(writeText).toHaveBeenCalledWith('abcdefgh');
    expect(button.querySelector('.mdi-check')).toBeTruthy();
    expect(screen.getAllByText('Copied').length).toBeGreaterThan(1); // toast + live region
    expect(screen.getByRole('status').textContent).toBe('Copied');
    act(() => { vi.advanceTimersByTime(2100); });
    expect(button.querySelector('.mdi-content-copy')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('on failure warns and selects the text for a manual copy', async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    mount();
    const input = screen.getByLabelText('Setup key');
    const select = vi.spyOn(input, 'select');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy setup key' })); });
    expect(screen.getByText('Could not copy')).toBeTruthy();
    expect(select).toHaveBeenCalled();
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole('button', { name: 'Copy setup key' }).querySelector('.mdi-content-copy')).toBeTruthy();
  });

  it('uses an explicit copyLabel and passes axe', async () => {
    const { container } = mount({ copyLabel: 'Copy the key' });
    expect(screen.getByRole('button', { name: 'Copy the key' })).toBeTruthy();
    expect(await axeViolations(container)).toEqual([]);
  });
});
