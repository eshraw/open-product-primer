## MODIFIED Requirements

### Requirement: oprim init SHALL prompt for mod selection when Claude Code is chosen as an agent
When the user selects Claude Code during `oprim init --advanced`'s agent-selection prompt, the system SHALL present a second interactive multi-select prompt listing the mods in the registry, allowing the user to select zero to many. Without `--advanced`, `oprim init` SHALL NOT prompt for mods: it keeps the mods listed in `claude_mods:` (none on a first run), and mods are added later by editing `claude_mods:` and running `oprim update`.

#### Scenario: Claude Code selected, mods prompt appears
- **WHEN** the user selects Claude Code during `oprim init --advanced`
- **THEN** a second multi-select prompt appears listing all registered mods, none pre-checked

#### Scenario: Claude Code not selected, mods prompt is skipped
- **WHEN** the user does not select Claude Code during `oprim init --advanced`
- **THEN** no mods prompt appears and `claude_mods:` is not written to `oprim/config.yaml`

#### Scenario: User selects zero mods
- **WHEN** the user deselects all options on the mods prompt
- **THEN** no hook files are installed and `oprim/config.yaml` stores `claude_mods: []`

#### Scenario: Default init installs no mods and asks nothing
- **GIVEN** `.claude/` exists and `oprim/config.yaml` has no `claude_mods:`
- **WHEN** the user runs `oprim init`
- **THEN** no mods or function-hooks prompt appears and no mod hook is installed
