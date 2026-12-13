## MODIFIED Requirements

### Requirement: Update SHALL refresh agent command integrations
`oprim update` SHALL refresh the oprim skills for supported AI tools from the package. When `oprim/config.yaml` contains an `agents:` list, update SHALL install for the declared agents; otherwise it SHALL fall back to detecting `.claude/` and `.cursor/` by directory presence. It SHALL remove oprim commands and skills from earlier versions (see `agent-skills`).

#### Scenario: Refresh for config-declared agents
- **WHEN** a user runs `oprim update` in a project with `agents: [claude, cursor]` in config
- **THEN** the command refreshes the oprim skills in both `.claude/skills/` and `.cursor/skills/`, regardless of which directories existed before

#### Scenario: Refresh by legacy detection
- **WHEN** a user runs `oprim update` in an initialized project with no `agents:` in config
- **THEN** the command refreshes the oprim skills for the detected assistant environments
