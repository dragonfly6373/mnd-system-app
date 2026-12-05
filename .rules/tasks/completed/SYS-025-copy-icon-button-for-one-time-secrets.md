# SYS-025: Icon-only copy button inside the one-time secret input

- **Status:** Completed (2026-12-05, run 18)
- **Priority:** P2
- **Plan:** [04 Security and IAM administration](../../plans/04-security-and-iam-administration.md) (UI follow-up of SYS-022)
- **Specification:** RULES.md §6 (styling, icons), user request 2026-12-05 during the IAM cutover rehearsal
- **Depends on:** SYS-022, SYS-045
- **Gates:** none (autopilot-approved brief)
- **Copies from the admin app:** none

## Objective
Show a one-time secret in a read-only input with an icon-only copy button floating inside its right edge, replacing the footer "Copy" text button.

## Scope / Non-scope
- In: new `src/common/components/ui/CopyableSecretField.jsx`; `OneTimeSecretDialog` uses it; the MFA setup key uses it; SCSS `.copyable-secret*` (tokens only, design twin synced); tests and Playwright specs.
- Out: recovery codes panel (a multi-line list with its own Copy/Download buttons), any backend change.

## Acceptance criteria
- Read-only monospace full-width input, selectable, `aria-label` = label, `spellCheck=false`, `autoComplete="off"`, right padding so text never runs under the button.
- `<button type="button">` named "Copy <label>", MDI `content-copy`, tooltip (existing `Tooltip`), shared focus ring, keyboard operable.
- Success: icon becomes `check` for 2 s, success notification, and a visually hidden `role="status"` announces it. Failure: warning notification and the input text is focused and selected.
- Footer has no Copy button; "Done" stays disabled until the checkbox is checked; dialog stays non-dismissible; secret stays in component state only.

## Implementation steps
1. `CopyableSecretField` (props: `value`, `copyValue`, `label`, `copyLabel`, `copiedTitle`, `failedTitle`, `failedBody`).
2. `OneTimeSecretDialog` uses it; footer reduced to "Done".
3. `MfaSetupPage` shows the grouped setup key in it; the raw key is what is copied.
4. Tests: `CopyableSecretField.test.jsx` (new), `OneTimeSecretDialog.test.jsx`, page tests (`getByDisplayValue`), specs `oidc-client-provisioning` and `publishable-keys`.

## Ledger
- 2026-12-05 (run 18): built. `content-copy` and `check` were already in `$used`. Scoped vitest (ui components, styles, architecture, iam, security, ClientsPage, PublishableKeysPage, MfaSetupPage): 33 files, 250 passed; eslint clean; `npm run build` ok. Playwright specs updated, NOT run (host). Full suite: not run (scoped per testing plan).
- 2026-12-05: ASSUMPTION (needs user confirmation): the visible field label above the input stays as text (`aria-hidden`, the input carries the accessible name); the tooltip opens above the button and is right-aligned so it does not leave the dialog.
- 2026-12-05: MFA setup key: the input shows the grouped key ("JBSW Y3DP …"); the clipboard gets the raw key as before; the failure toast keeps the one-line copy of `MFA_COPY.copyFailed`.
