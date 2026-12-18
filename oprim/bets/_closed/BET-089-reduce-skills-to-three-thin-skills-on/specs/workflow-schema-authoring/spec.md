## MODIFIED Requirements

### Requirement: Workflow content SHALL be defined as a declarative schema + template pair
Only the portfolio PM-loop workflows (capture, triage, ingest, start-day, plan-week, stakeholder-update, roadmap-comms, publish) and the Claude reviewer personas SHALL remain schema + template pairs under `packages/cli/src/workflows/`, until BET-092 moves them out. The core workflows are the three static skills of `agent-skills`.

#### Scenario: Core workflows are no longer schema pairs
- **WHEN** the CLI package is built
- **THEN** `packages/cli/src/workflows/` contains no schema or template for bet, pdr, criteria, review, archive, context, sequence, spec-authoring, promote, explore, reconcile or tutorial

### Requirement: A workflow schema MAY declare the workspace modes it installs in
`<id>.schema.yaml` MAY carry `modes: [product, portfolio]` (any non-empty subset); an absent `modes` SHALL mean both modes. `oprim init` and `oprim update` SHALL install a workflow for an agent only when the workspace mode is in its `modes`.

#### Scenario: Portfolio-only workflow skipped in product mode
- **GIVEN** a bundled schema with `modes: [portfolio]`
- **WHEN** `oprim update` runs in a product workspace
- **THEN** no file for that workflow is written for any agent

### Requirement: Installed workflow sets SHALL be derived from schemas, not hard-coded per agent
The remaining schema workflows installed per agent SHALL be computed from the bundled schemas' `order`, agent targets and `modes`. A workflow without `order` SHALL NOT be installed.

#### Scenario: PM loop installed in portfolio mode
- **WHEN** `oprim update` runs in a portfolio workspace for Claude
- **THEN** the PM-loop skills and reviewer personas are installed in `order`, alongside `oprim-why` and `oprim-portfolio`

## REMOVED Requirements

### Requirement: A project SHALL be able to override a single workflow definition without editing CLI source

### Requirement: An invalid workflow override SHALL fail with an actionable error, not silently fall back
