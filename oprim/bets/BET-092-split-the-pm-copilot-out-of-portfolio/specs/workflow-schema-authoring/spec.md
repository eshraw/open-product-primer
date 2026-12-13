## MODIFIED Requirements

### Requirement: Workflow content SHALL be defined as a declarative schema + template pair
The PM-copilot workflows (capture, triage, ingest, start-day, plan-week, stakeholder-update, roadmap-comms, publish) and the Claude reviewer personas SHALL be schema + template pairs under `packages/pm/src/workflows/`. The core package SHALL hold no workflow schema or template; its workflows are the three static skills of `agent-skills`.

#### Scenario: Core workflows are no longer schema pairs
- **WHEN** the CLI package is built
- **THEN** neither `packages/cli/src/workflows/` nor `packages/cli/dist/workflows/` exists

#### Scenario: Copilot workflows built
- **WHEN** the pm package is built
- **THEN** `packages/pm/dist/workflows/` holds the eight workflow and three persona schema + template pairs

### Requirement: Installed workflow sets SHALL be derived from schemas, not hard-coded per agent
The copilot skills and agents `oprim-pm` installs per agent SHALL be computed from the bundled schemas' `order` and agent targets. A workflow without `order` SHALL NOT be installed.

#### Scenario: PM loop installed by the copilot
- **WHEN** `oprim-pm update` runs for Claude
- **THEN** the copilot skills and reviewer personas are installed in `order`, and the core skills are left as they were

## REMOVED Requirements

### Requirement: A workflow schema MAY declare the workspace modes it installs in
