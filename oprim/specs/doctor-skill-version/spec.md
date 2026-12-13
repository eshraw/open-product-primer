## Requirements

### Requirement: Doctor warns when installed Claude skills differ from CLI-bundled content
For each detected agent's skills directory, doctor SHALL compare each installed oprim skill's `SKILL.md` and `reference.md` byte-for-byte against the bundled files. A difference SHALL be a non-required warning per drifted skill. There is no Step 0 block to strip: skill files are identical everywhere (INV-SKILLS-02).

#### Scenario: Installed skill is out of date
- **WHEN** `oprim doctor` runs and `.cursor/skills/oprim-why/reference.md` differs from the bundled file
- **THEN** doctor outputs a non-required warning: `agent: Cursor skill oprim-why is out of date` with note `Run 'oprim update' to refresh`

#### Scenario: Installed skill matches
- **WHEN** `.claude/skills/oprim-why/` matches the bundled files
- **THEN** no skill drift warning for `oprim-why` appears

### Requirement: Doctor skips skill version check when .claude/skills/ is absent
Doctor SHALL check only agents whose skills directory exists; an absent directory produces no skill drift warnings.

#### Scenario: No agent skills directory
- **WHEN** `oprim doctor` runs and no agent skills directory exists
- **THEN** no skill drift warnings appear in doctor output

### Requirement: Doctor skips skill version check for skills not present in the installed directory
Doctor SHALL only check skills that are already installed. Missing skills are covered by existing agent-environment checks, not by skill-drift checks.

#### Scenario: Skill not yet installed
- **WHEN** `oprim doctor` runs and `.claude/skills/oprim-criteria/` does not exist
- **THEN** no skill drift warning for `oprim-criteria` appears (absence is not flagged here)
