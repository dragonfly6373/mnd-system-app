import { useEffect, useState } from 'react';
import { MFA_COPY } from '../utils/mfa-copy.js';

const QR_SIZE = 192;

/**
 * The setup QR code (user decision 2026-12-04 (Q1-QR), SYS-045). Renders the `otpauth://` URI the caller holds in
 * memory into a data URL with the `qrcode` package (MIT, loaded on demand so it stays out of the main bundle): no network
 * call, no third-party service, nothing stored or logged. `img-src data:` is allowed by the SYS-033 CSP. The setup key and
 * the link next to it stay the fallback; if the URI is missing or the encoder fails, a short note says so.
 */
export function QrSlot({ uri }) {
  const [state, setState] = useState({ uri: null, src: null, failed: false });

  useEffect(() => {
    if (!uri) return undefined;
    let current = true;
    import('qrcode')
      .then((qr) => (qr.default ?? qr).toDataURL(uri, { errorCorrectionLevel: 'M', margin: 2, width: QR_SIZE }))
      .then((src) => { if (current) setState({ uri, src, failed: false }); })
      .catch(() => { if (current) setState({ uri, src: null, failed: true }); }); // never log the error: it may carry the URI
    return () => { current = false; };
  }, [uri]);

  if (!uri) return <p className="text-small text-muted">{MFA_COPY.qrUnavailable}</p>;
  if (state.uri === uri && state.failed) return <p className="text-small text-muted">{MFA_COPY.qrUnavailable}</p>;
  if (state.uri !== uri || !state.src) return null;
  return <img src={state.src} width={QR_SIZE} height={QR_SIZE} alt={MFA_COPY.qrAlt} />;
}
