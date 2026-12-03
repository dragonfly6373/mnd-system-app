# Project Continuity & Agent Governance: Admin Web App

## 1. Project Charter
* **Base Directory:** `.rules`
* **Core Goal:** adding more description
* **Invariants & Non-Goals:**
  * **Invariants:**
    - adding more description
  * **Non-Goals:**
    - adding more description
* **Ultimate Success Criteria:**
  - adding more description

## 2. External Referenced Resources & Local Paths
- adding more description

## 3. Source-Verified Repository Structure
* adding more description

### Runtime and Security Facts
* adding more description

## 4. Continuity File Structure & Operating Protocols
The `.rules/` topology is structured as follows:
- `adr/`: Architectural Decision Records documenting significant, durable architectural choices.
- `specs/`: Technical specifications for protocol formats, message schemas, and agent interfaces.
- `plans/`: Strategic roadmaps, phased integration plans, and milestone documentation.
- `tasks/`: Task lifecycle directories:
  - `tasks/*.md`: Currently active tasks being executed.
  - `tasks/completed/`: Completed tasks archived for auditing.
- `local.env`: Gitignored machine-local environment variables and API keys.
- `RULES.md`: Canonical project charter and session startup instructions.

## 5. Session Bootstrapping & Agent Workflow
When starting or resuming work in this repository:
1. Read `.rules/RULES.md` to align with the project charter, constraints, and architecture.
2. Inspect `.rules/tasks/active/` to identify the active task and current objectives.
3. Review relevant architectural records in `.rules/adr/` and specifications in `.rules/specs/`.
4. Transition task files between `backlog/`, `active/`, and `completed/` as implementation milestones are completed.

```
