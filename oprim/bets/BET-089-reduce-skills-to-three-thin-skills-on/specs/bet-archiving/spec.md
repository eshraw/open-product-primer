## MODIFIED Requirements

### Requirement: oprim init and oprim update SHALL install the archive skill, command, hook script, and settings.json entry
Closing a bet is part of the `oprim-why` skill. When `oprim init` or `oprim update` installs for the Claude agent, the installer SHALL write `.claude/skills/oprim-why/`, write the executable `.claude/hooks/on-prompt-submit.sh` and `.claude/hooks/on-stop.sh`, and merge their UserPromptSubmit and Stop entries into `.claude/settings.json` without clobbering existing entries. No archive command file is written.

#### Scenario: Fresh install via oprim init
- **WHEN** a user runs `oprim init` and selects Claude as the agent
- **THEN** `oprim-why` and both hook scripts are present, both hooks are registered in settings.json, and `.claude/commands/` is not created

#### Scenario: Idempotent re-run via oprim update
- **WHEN** a user runs `oprim update` on a project where the hooks are already registered
- **THEN** no duplicate hook entry is added to settings.json
