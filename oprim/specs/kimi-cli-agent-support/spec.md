## Requirements

### Requirement: oprim SHALL detect a Kimi CLI environment by checking for a .kimi/ directory
The system SHALL treat a `.kimi/` directory present at the project root as a Kimi CLI environment indicator and SHALL return `'kimi'` from `detectAvailableAgents()` when that directory exists.

#### Scenario: .kimi/ directory present at project root
- **WHEN** a `.kimi/` directory exists at the repository root
- **THEN** `detectAvailableAgents()` includes `'kimi'` in the returned list

#### Scenario: .kimi/ directory absent
- **WHEN** no `.kimi/` directory exists at the repository root
- **THEN** `detectAvailableAgents()` does not include `'kimi'` in the returned list

### Requirement: oprim SHALL install native skill files for Kimi CLI under .skills/, not .kimi/skills/
When the user selects Kimi CLI during `oprim init` or `oprim update`, the system SHALL write oprim skill files to `.skills/<name>/SKILL.md` at the project root — not `.kimi/skills/` — for the same set of oprim workflows installed for Poolside, Mistral Vibe, and Qwen Code: pdr, bet, note, criteria, review, archive, sequence. This deviates from the `.<agent>/skills/` pattern used by other dual-install agents because it matches Kimi CLI's actual skill-discovery convention.

#### Scenario: Skills written to .skills/, not .kimi/skills/
- **WHEN** Kimi CLI is selected and `.kimi/` exists
- **THEN** the command writes one `SKILL.md` file per oprim workflow under `.skills/`
- **AND** no skill files are written under `.kimi/skills/`
- **AND** each file follows the Agent Skills (agentskills.io) SKILL.md format with YAML frontmatter and Markdown instructions

#### Scenario: Install reports what was written
- **WHEN** Kimi CLI installation completes
- **THEN** the command prints a confirmation line for each `.skills/<name>/SKILL.md` file written

### Requirement: oprim SHALL create the .kimi/ and .skills/ directories during install if they do not exist
When the user selects Kimi CLI, the system SHALL create `.kimi/` if absent (for detection) and independently create `.skills/` if absent (for skill files) before writing, and SHALL emit a notice for each directory created.

#### Scenario: .kimi/ created when absent
- **WHEN** Kimi CLI is selected and `.kimi/` does not exist
- **THEN** the command creates `.kimi/` and prints a notice that `.kimi/` was created

#### Scenario: .skills/ created when absent
- **WHEN** Kimi CLI is selected and `.skills/` does not exist
- **THEN** the command creates `.skills/`, writes the skill files under it, and prints a notice that `.skills/` was created

### Requirement: oprim SHALL install workflow instructions for Kimi CLI by appending to AGENTS.md
When the user selects Kimi CLI during `oprim init` or `oprim update`, the system SHALL write a short oprim block to `AGENTS.md`, creating the file if it does not exist, delimited by `<!-- oprim:start -->` and `<!-- oprim:end -->`. The block SHALL name the installed oprim skills and where they live, and SHALL hold no workflow steps: the steps live in the skills (see `agent-skills`). Content outside the delimiters SHALL be left unchanged.

#### Scenario: First-time install
- **WHEN** Kimi CLI is selected and `AGENTS.md` does not exist
- **THEN** the command creates `AGENTS.md` with the oprim block, which lists `oprim-why` (and `oprim-how` or `oprim-portfolio` when installed)

#### Scenario: Re-run replaces only the oprim block
- **WHEN** `AGENTS.md` already has user content and an oprim block
- **THEN** only the text between the delimiters is replaced, and the command reports `AGENTS.md` as written
