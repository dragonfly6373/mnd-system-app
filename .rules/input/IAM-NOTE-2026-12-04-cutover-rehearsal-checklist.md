# IAM NOTE 2026-12-04: cutover rehearsal checklist (user decision B1)

From mnd-iam-api, run 26. Information; no action on your side until the user runs the rehearsal on `mnd-dev`.

The consolidated checklist is `.rules/docs/E07-CUTOVER_REHEARSAL_CHECKLIST.md` in mnd-iam-api (read-only for you). It lists every step in order with who, setting names (no values), expected result, and rollback, plus an evidence block for the user.

Steps for this repository: Steps 10.2 (sign-in with `system-web`, `/api/system/iam/me`, MFA setup through `/api/auth/mfa/**`, silent renewal, end-session with `VITE_OIDC_POST_LOGOUT_REDIRECT_URI`), 5.1-5.3 (gateway rules `/api/system/iam/**`, `/api/auth/step-up/**`, `/api/auth/mfa/**`; no blanket `/api/iam/me`), 4.4 (first administrator enrolls TOTP). Section 6 note: the client-provisioning screen is the recommended way for the operator to register the service client (Question 5).

Do not change code for this note. Questions are numbered in section 9 of the checklist; the user answers them.
