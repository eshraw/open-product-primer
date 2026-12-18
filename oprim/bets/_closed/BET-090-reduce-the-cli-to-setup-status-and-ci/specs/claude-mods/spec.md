## MODIFIED Requirements

### Requirement: oprim claude-mods SHALL let an existing install select mods interactively
An existing Claude Code install SHALL change its mods by editing `claude_mods:` in `oprim/config.yaml` and running `oprim update`, which installs every listed mod, removes the hook entries of mods no longer listed, and leaves unrelated hooks alone. Unknown mod IDs SHALL be reported and skipped. There is no interactive mods command.

#### Scenario: Add a mod to an existing install
- **GIVEN** `claude_mods: [spec-delta-drift-interceptor]`
- **WHEN** the user adds `cross-bet-conflict-live-check` to the list and runs `oprim update`
- **THEN** both mods' hooks are installed and no other `.claude/settings.json` entry changes

#### Scenario: Remove a mod
- **WHEN** the user removes a mod from `claude_mods:` and runs `oprim update`
- **THEN** that mod's hook entries are removed and the remaining mods stay installed
