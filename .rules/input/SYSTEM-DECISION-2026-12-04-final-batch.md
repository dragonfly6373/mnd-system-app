# User decisions 2026-12-04 ~11:55 (final batch), system-webapp part

Source: `/contracts/system-notes/SYSTEM-DECISION-2026-12-04-final-batch.md` (orchestrator session 15).

- SYS-044: the 401 renew-and-retry-once rule is CONFIRMED, including plain POSTs without a step-up proof.
- SYS-045: NO automatic redirect to the MFA setup after sign-in is CONFIRMED (CTA / manual navigation).
- HSTS / CSP at the gateway edge: no change to SYS-033 (TLS and HSTS stay at the gateway edge; record only). Caution for the user: `preload` takes effect only after submission to the browser preload list and is hard to undo.
- FYI: `qrcode` 1.5.4 pulls `dijkstrajs`, `pngjs`, `yargs` (already listed in RULES §3).
