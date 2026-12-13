## MODIFIED Requirements

### Requirement: Portfolio installs SHALL provide c-level, eng-lead and data-eng reviewer agents for Claude
When `claude` is a selected agent, `oprim-pm init` and `oprim-pm update` SHALL write `.claude/agents/c-level.md`, `.claude/agents/eng-lead.md` and `.claude/agents/data-eng.md`, in product and portfolio mode alike. They SHALL NOT be written for other agents, and the core `oprim init`/`update` SHALL never write them. Persona bodies SHALL be bundled schema + template pairs (`persona-<name>`) in the pm package.

#### Scenario: Copilot with Claude
- **WHEN** `oprim-pm update` runs with `claude` selected
- **THEN** the three agent files exist under `.claude/agents/`

#### Scenario: Core only
- **WHEN** `oprim update` runs in a portfolio workspace
- **THEN** no file under `.claude/agents/` is created by oprim
