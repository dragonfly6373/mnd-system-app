# ADR-002: Scope split between `mnd-system-webapp` and `mnd-admin-webapp`

- **Status:** **Accepted (2026-12-03, user decision 2026-12-03 (ADR-002 = B))**. Written 2026-12-03 (setup run 1); answered the same day. Option B: this app hosts only NEW platform operations; the platform screens that exist in `mnd-admin-webapp` stay there unchanged. One host per screen. Tasks that were marked `[ADR-002 = A]` are not planned.
- **Related:** `RULES.md` §1; [ADR-001](./ADR-001-system-webapp-architecture.md); store ADR-025 (names `system-webapp` as the Super Admin surface), ADR-036 (platform roles, "E11 … expected to reuse it"), ADR-038 (`mnd-admin-webapp` as the E11 client).

## Question
The admin app is the merchant/store control plane and today also hosts platform screens. This app is the platform operations control plane for system operators, security administrators and IT. Which platform screens live where?

## Evidence
User decisions and backend facts (all quoted from files, not inferred):
- **Follow-up 8, 2026-12-04:** the chat moderation UI is built in `mnd-admin-webapp` "avoiding delivery blocks for `mnd-system-webapp`" (`/contracts/admin-notes/DECISION-2026-12-04-followups-1-9.md`). The wording says admin is a bridge because the system app does not exist yet, not that platform screens belong there for good.
- **Decision F, 2026-12-03:** TASK-032 (platform roles UI) is approved *in the admin app*; it "settles the old open question 'this app or the system web app': this app" (`ADMIN-DECISION-2026-12-03-f-task032.md`). A precedent for admin hosting a platform screen.
- **D24 (M2), 2026-12-03:** the user named `system-webapp` for platform staff dispute work; store records the UI host "as an open point, not decided" (`STORE-DECISION-2026-12-03-d24-option7-m1-m7.md`).
- **Decision 25, 2026-12-03:** one base URL and one token for admin; applied here too. Not a statement about which app hosts what.
- **Backend:** store ADR-025 §"Super Admin → system-webapp → `/system/stores/*`"; store ADR-036 "E11 (system admin web app) is expected to reuse" platform permissions; the IAM SADD lists system-webapp as an SSO client. The backend's platform routes are all `/system/**` and permission-gated, so they are host-agnostic: both apps can call them.
- **Already built or backlogged in the admin app** (`mnd-admin-webapp/src/app/routes/route-table.js`, 2026-12-03): workflows list/run (`platform.workflows.read|operate`), chat reports (`platform.chat.moderate`), platform roles, role permissions editor and role audit (`platform.roles.grant`), search indexes (`platform.search.read`), notifications log (`platform.notifications.read`), platform dashboard section on the home page, survey reward assignments (`platform.promotion.manage`), platform surveys, templates and ideas (`platform.feedback.*.manage`), local market platform screens (`platform.localmarket.manage`), platform pricing/catalog/inventory shared-resource access. Backlogged and blocked on the gateway route: TASK-035 (platform MFA reset), TASK-036 (client provisioning).
- **Not built anywhere and with no UI host yet:** `platform.ui.defaults.manage` management of system default layouts/views, cross-store publishable keys (`platform.api_keys.manage`), outbox event operations, health, platform audit across domains, identity/user lookup, MFA status and sessions.

## Options
| Option | Description |
| --- | --- |
| **A** | This app takes over **all** `platform.*` screens. The admin app keeps store/merchant screens only; its platform screens are migrated here and then removed from admin. |
| **B** | This app hosts only **new** platform operations (security/IAM administration not yet built, audit, platform configuration such as UI defaults and publishable keys, health, outbox/event operations, cross-domain recovery). The platform screens that already exist in admin stay there, unchanged. TASK-035/036 (blocked, not started) may be hosted here instead of admin if the user chooses. |
| **C** | This app is not built. Admin keeps everything and gains the new platform screens. |

## Comparison
| Criterion | A | B | C |
| --- | --- | --- | --- |
| Duplication | None after migration; temporary double-hosting during it | None (one host per screen); two apps share copied foundation code (ADR-001 D6) | None; one app |
| Migration cost | High: re-implement ~20 working, tested screens (workflows, chat, roles, notifications, search, surveys, ideas, local market, rewards) plus e2e, then delete them from admin (admin edits are outside this repo and need the user) | None for existing screens; new screens only | None |
| Delivery risk | Large rewrite before any new capability is delivered; duplicated bug-fix windows | Low: new capability lands without touching admin | Lowest build cost, but admin keeps growing a platform surface its audience (merchants) never needs |
| One login / one token | Same IAM, a second OIDC client; needs the token-audience answer (ADR-001 D4) | Same | Single client, nothing to decide |
| Least privilege / attack surface | Best: platform-only bundle, no commerce code, no store context; smaller blast radius for a platform-admin session | Good for new screens; existing platform screens still ship inside the merchant bundle | Worst: platform admin actions in the merchant app's bundle and deployment |
| User wording | Matches ADR-025 and "system-webapp for platform staff"; contradicts nothing | Matches follow-up 8 (admin is the bridge), decision F (roles stay in admin) and ADR-025's intent for the future | Contradicts the user naming `system-webapp` repeatedly |
| Reversibility | Hard to undo | Easy: a screen can move later by a recorded decision | Easy to start building the app later |

## Recommendation
**B, with a recorded path to A by exception.** Reasons:
1. The user's own follow-up 8 wording treats admin as the delivery bridge "avoiding delivery blocks" while `mnd-system-webapp` does not exist, and decision F kept platform roles in admin on purpose. B respects both without rewriting working, tested screens.
2. B delivers value fastest: foundation (Plans 01–02) is independent of the answer, and Plan 03/04 build the screens that **no app hosts yet** (UI defaults, publishable keys, outbox operations, health, audit, MFA reset, client provisioning).
3. B avoids duplication by a hard rule: a platform screen has exactly one host. If the user later wants A for a screen group (for example all security screens), a one-line decision per group moves it, with a migration task and a redirect in admin; nothing is lost by waiting.
4. A is the right long-term shape for least privilege, but doing it first is the most expensive step and also needs the token-audience decision and a second client in production before any operator can work.
5. C is cheap but leaves security administrators and IT inside the merchant app and ignores the user's repeated naming of `system-webapp`; keep it as the fallback if the user wants zero new frontend.

If the user prefers A, the plans carry a pre-written migration phase (Plan 05, SYS-035) and the Plan 03 screens become ports of the admin code instead of new builds.

## What each answer changes in the plans
| Item | A | B (recommended) | C |
| --- | --- | --- | --- |
| Plan 01–02 foundation | unchanged | unchanged | not built |
| SYS-011 platform home (dashboard summary) | built | built (new platform home) | n/a |
| SYS-012 workflows, SYS-013 notifications, SYS-014 search indexes, SYS-015 chat moderation | ported from admin | **not built** (stay in admin) | n/a |
| SYS-016 UI defaults, SYS-017 health, SYS-018 outbox operations, SYS-019 publishable keys | built | built | built in admin |
| SYS-020 local market / feedback / pricing platform screens | ported | not built | n/a |
| SYS-021 MFA reset, SYS-022 client provisioning | built here (admin TASK-035/036 withdrawn) | built here **or** left in admin: sub-question for the user | built in admin |
| SYS-023 platform roles, permissions, audit | ported | not built (admin TASK-032 stays) | n/a |
| SYS-035 migration and retirement of admin platform screens | executed | skipped | n/a |

## Sub-questions to answer with it
1. Home page: does the system app's home show the platform dashboard summary even when admin does too (B)? Recommendation: yes, it is a read-only view of one route; duplicating a card is cheaper than cross-app links.
2. Cross-app links: under B, should a system-app row link to an admin screen (for example a run detail)? Recommendation: no links across apps in v1; operators bookmark each app.
3. Admin TASK-035 and TASK-036: host here or in admin? Recommendation under B: here, because they are new, security-sensitive and not started.

## Decision record
- **Date / source:** 2026-12-03, user decision 2026-12-03 (ADR-002), file `/contracts/system-notes/SYSTEM-DECISION-2026-12-03-first-task-adr002-shared-code.md`.
- **Answer:** **B**, and admin TASK-035 (platform MFA reset) and TASK-036 (client provisioning) are hosted in `mnd-system-webapp` (sub-question 3). They leave the admin backlog ("moved to mnd-system-webapp by user decision 2026-12-03 (ADR-002 B)"); here they are SYS-021 and SYS-022, gated on the IAM cutover (user decision 2026-12-03 (decision 25)).
- **Rule:** this app hosts only NEW platform operations (security/IAM administration, audit, platform configuration such as UI defaults and publishable keys, health, outbox/event operations, cross-domain recovery). The screens that already exist in the admin app stay there unchanged. A screen group can move later only by a recorded user decision.
- **Sub-question 1 (home shows the platform dashboard summary even when admin does too): ASSUMPTION (needs user confirmation).** Not asked separately; the recommendation (yes) is kept.
- **Sub-question 2 (no cross-app links in v1): ASSUMPTION (needs user confirmation).** Not asked separately; the recommendation (no links) is kept.
- **Plan changes:** the `[ADR-002 = A]` branches (SYS-012 to SYS-015, SYS-020, SYS-023) are removed from the active plans. Plan 05's migration phase (SYS-035) is kept only as "not planned, available by a later decision". Option A's pre-written migration path stays documented above for that later decision.
