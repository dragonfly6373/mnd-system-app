import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QrSlot } from './QrSlot.jsx';

const toDataURL = vi.hoisted(() => vi.fn());
vi.mock('qrcode', () => ({ default: { toDataURL } }));

const URI = 'otpauth://totp/i1?secret=JBSWY3DPEHPK3PXP';

describe('QrSlot (SYS-045, user decision 2026-12-04 (Q1-QR))', () => {
  afterEach(() => { cleanup(); toDataURL.mockReset(); });

  it('renders the URI into an image with an accessible name, from a data URL', async () => {
    toDataURL.mockResolvedValue('data:image/png;base64,QR');
    render(<QrSlot uri={URI} />);
    const image = await screen.findByRole('img', { name: 'QR code for the authenticator app setup' });
    expect(image.getAttribute('src')).toBe('data:image/png;base64,QR');
    expect(toDataURL).toHaveBeenCalledTimes(1);
    expect(toDataURL.mock.calls[0][0]).toBe(URI);
  });

  it('says so, without logging anything, when the encoder fails', async () => {
    const spies = ['log', 'warn', 'error'].map((name) => vi.spyOn(console, name).mockImplementation(() => {}));
    toDataURL.mockRejectedValue(new Error(`bad ${URI}`));
    render(<QrSlot uri={URI} />);
    expect(await screen.findByText('The QR code could not be shown. Use the link or the setup key.')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    spies.forEach((spy) => { expect(spy).not.toHaveBeenCalled(); spy.mockRestore(); });
  });

  it('shows the note and never calls the encoder without a usable URI', () => {
    render(<QrSlot uri={null} />);
    expect(screen.getByText('The QR code could not be shown. Use the link or the setup key.')).toBeTruthy();
    expect(toDataURL).not.toHaveBeenCalled();
  });
});
