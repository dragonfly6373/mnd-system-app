# SYS-026: Client provisioning as left-side vertical tabs

- **Status:** Completed (2026-12-05, run 19)
- **Priority:** P2
- **Plan:** [04 Security and IAM administration](../../plans/04-security-and-iam-administration.md) (UI follow-up of SYS-022)
- **Specification:** RULES.md §6 (styling), user request 2026-12-05
- **Depends on:** SYS-022, SYS-025
- **Gates:** none (autopilot-approved brief)

## Request (verbatim, 2026-12-05)
"Update UI make client provisioning display as left side tabs for: Client provisioning / Register a Mini App client / Register a Mini App client / Rotate a client secret".

ASSUMPTION (needs user confirmation): the list repeats one item and the page has exactly three forms. Reading: the page "Client provisioning" (`/security/clients`) shows a LEFT-SIDE vertical tab list with three tabs: "Register a service client", "Register a Mini App client", "Rotate a client secret", each showing its existing form card.

## Scope
- In: shared `Tabs` gets `orientation` ('horizontal' default | 'vertical'); `ClientsPage` uses it; SCSS `.tabs-layout`, `.tabs--vertical` (design twin synced); tests; e2e spec update.
- Out: other pages, the one-time secret dialog and double-submit guard (stay page-level, unchanged).

## Acceptance criteria
- Vertical: `aria-orientation="vertical"`, Up/Down move and select (wrapping, skipping disabled), Home/End jump, Left/Right ignored; horizontal users unchanged. Automatic activation; panels stay mounted.
- Layout: tablist in a left column (`--settings-nav-width`), panel right; below the medium breakpoint the list stacks full-width above the panel (keeps the vertical arrow keys consistent with what is drawn). Selected tab: left border + muted background; global focus ring.
- ClientsPage: intro above; default tab service; `?tab=service|mini-app|rotate` in the URL (search params), unknown value falls back to service.

## Ledger
- 2026-12-05 (run 19): built. Scoped vitest (ui components, styles, architecture, security, ClientsPage): 97 passed; eslint clean; `npm run build` ok. `e2e/oidc-client-provisioning.spec.js` updated (selects the tab before each form), NOT run (host). Full suite: not run (scoped per testing plan).
- 2026-12-05: ASSUMPTION (needs user confirmation): the reading of the request above (three tabs, not four).
- 2026-12-05: ASSUMPTION (needs user confirmation): below the medium breakpoint the tab list stacks full-width above the panel (not a scrolling row), so the Up/Down keys match what is drawn; tab switches use `replace` so the history is not filled; selected tab = left border + muted background.
