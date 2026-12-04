import { MFA_COPY } from '../utils/mfa-copy.js';

/**
 * Where the setup QR code goes. A QR renderer needs a new dependency, which needs the user's approval, so this slot shows
 * a short note instead ("QR display pending dependency approval", SYS-045 ledger). When a renderer is approved, render it
 * here from the `otpauth://` URI the caller already holds in memory; nothing else on the page changes.
 */
export function QrSlot() {
  return <p className="text-small text-muted">{MFA_COPY.qrPending}</p>;
}
