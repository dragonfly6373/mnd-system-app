# User decision 2026-12-04 ~10:45 (orchestrator session 15): QR library for the MFA setup screen

- Asked: the I1 MFA setup screen should show a QR code, but no QR library exists in mnd-system-webapp or its siblings.
  Option A (recommended): approve a small, well-known QR package (e.g. `qrcode`, MIT, no runtime dependencies) for
  mnd-system-webapp only. Option B: no QR, secret + `otpauth://` link only.
- The user answered: "The QR library approved" -> Option A APPROVED.
- Scope: mnd-system-webapp only. Use `qrcode` (npm, MIT) at its current stable version, pinned in package.json and the
  lockfile; render client-side to a canvas or data URL inside the `QrSlot` (no network call, no third-party QR service);
  the `otpauth://` URI must never leave the browser. If `img-src` needs `data:` it is already allowed by the SYS-033 CSP.
  Record the dependency in the ADR/RULES dependency list.
