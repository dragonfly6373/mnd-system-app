# Plan 5: Integration and Readiness

## Outcome
Cross-domain recovery flows, live-stack verification, a production container image and a readiness review; plus the optional migration of admin platform screens if ADR-002 chooses A.

## Sequence
| Task | Outcome | Depends on | Gates |
| --- | --- | --- | --- |
| SYS-031 | Cross-domain recovery journeys (failed workflow → events → notifications) wired with links and e2e | Plan 03 screens that are hosted here | [SR-03] if events are included |
| SYS-032 | Live-stack e2e (`playwright.live.config.js`, preflight, role states, phone-code budget notes) | SYS-007 to SYS-010 | [AUD], [SR-01], [HOST] |
| SYS-033 | Production image (nginx static, `/healthz`, security headers/CSP, build args are public) | SYS-001, SYS-005 | none |
| SYS-034 | Readiness review: security checklist, accessibility pass, performance budget measurement, docs refresh | Plans 01–04 as built | none |
| SYS-035 | Migration and retirement of admin platform screens (ports verified, admin redirects, user performs the admin edits) | Plans 03–04 ports | [ADR-002 = A]; admin edits are outside this repo and need the user |

## Dependencies and risks
- SYS-035 never edits `/mnd-admin-webapp`; it produces the migration checklist and verified ports, and the user (or an admin-repo session) removes the admin screens.
- Live specs share one database and inbox; run serially without retries; traces stay off.

## Exit criteria
- `npm run check` and stubbed Playwright pass; the live suite passes on the host; the image builds and serves `/healthz`; the readiness review has no open high finding.
