# Specifications

Specifications describe intended behavior and the verified backend contract each screen relies on. They are not backend contracts: the backend repositories are (see `RULES.md` §7). Items marked **needs SYSTEM-REQ** have no backend route today.

| Specification | Scope |
| --- | --- |
| [02-1 SAD: System Webapp](./02-1_SAD_System_Webapp.md) | Screens and journeys per domain mapped to real routes, state and caching, errors, security (MFA, step-up, audit), performance budgets |

The original architecture draft is kept verbatim in [`../input/`](../input/) with a [processing summary](../input/PROCESSING-SUMMARY.md) that says what was adopted, changed, deferred or rejected.

Naming: SADs follow the backend numbering style (`02-<n>_SAD_<Name>.md`); further specs are added when a plan needs them.
