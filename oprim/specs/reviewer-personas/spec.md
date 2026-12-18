## Requirements

### Requirement: Portfolio installs SHALL provide c-level, eng-lead and data-eng reviewer agents for Claude
When `claude` is a selected agent, `oprim-pm init` and `oprim-pm update` SHALL write `.claude/agents/c-level.md`, `.claude/agents/eng-lead.md` and `.claude/agents/data-eng.md`, in product and portfolio mode alike. They SHALL NOT be written for other agents, and the core `oprim init`/`update` SHALL never write them. Persona bodies SHALL be bundled schema + template pairs (`persona-<name>`) in the pm package.

#### Scenario: Copilot with Claude
- **WHEN** `oprim-pm update` runs with `claude` selected
- **THEN** the three agent files exist under `.claude/agents/`

#### Scenario: Core only
- **WHEN** `oprim update` runs in a portfolio workspace
- **THEN** no file under `.claude/agents/` is created by oprim

### Requirement: Each reviewer persona SHALL append a perspective section to the file it reviews
`c-level` SHALL review bet decisions, `eng-lead` SHALL review spec deltas and `design.md`, and `data-eng` SHALL review `criteria.yaml` (as a YAML comment block) or its bet's decision. Each SHALL append exactly one `## <persona> perspective` section (dated) and SHALL NOT edit existing content. Re-reviewing SHALL append a new dated section rather than replacing the previous one.

#### Scenario: c-level reviews a bet
- **GIVEN** a portfolio bet decision without a persona section
- **WHEN** the c-level agent reviews it
- **THEN** the file ends with `## c-level perspective` followed by a dated review
- **AND** all prior content is byte-identical

#### Scenario: data-eng reviews criteria.yaml
- **WHEN** the data-eng agent reviews `criteria.yaml`
- **THEN** the review is appended as `# ## data-eng perspective` comment lines and the YAML still parses to the same data
