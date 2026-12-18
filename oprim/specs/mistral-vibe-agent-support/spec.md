## Requirements

### Requirement: oprim SHALL detect a Mistral Vibe environment by checking for a .vibe/ directory
The system SHALL treat a `.vibe/` directory present at the project root as a Mistral Vibe environment indicator and SHALL return `'vibe'` from `detectAvailableAgents()` when that directory exists.

#### Scenario: .vibe/ directory present at project root
- **WHEN** a `.vibe/` directory exists at the repository root
- **THEN** `detectAvailableAgents()` includes `'vibe'` in the returned list

#### Scenario: .vibe/ directory absent
- **WHEN** no `.vibe/` directory exists at the repository root
- **THEN** `detectAvailableAgents()` does not include `'vibe'` in the returned list

### Requirement: oprim SHALL install native skill files for Mistral Vibe under .vibe/skills/
When the user selects Mistral Vibe during `oprim init` or `oprim update`, the system SHALL write oprim skill files to `.vibe/skills/<name>/SKILL.md` for the same set of oprim workflows installed for Poolside: pdr, bet, note, criteria, review, archive, sequence.

#### Scenario: Skills written to .vibe/skills/
- **WHEN** Mistral Vibe is selected and `.vibe/` exists
- **THEN** the command writes one `SKILL.md` file per oprim workflow under `.vibe/skills/`
- **AND** each file follows the Agent Skills (agentskills.io) SKILL.md format with YAML frontmatter and Markdown instructions, matching the format Vibe's own skill auto-discovery expects

#### Scenario: Install reports what was written
- **WHEN** Mistral Vibe installation completes
- **THEN** the command prints a confirmation line for each `.vibe/skills/<name>/SKILL.md` file written

### Requirement: oprim SHALL create the .vibe/ directory during install if it does not exist
When the user selects Mistral Vibe and `.vibe/` is absent, the system SHALL create the directory before writing skill files and SHALL emit a notice that the directory was created.

#### Scenario: .vibe/ created when absent
- **WHEN** Mistral Vibe is selected and `.vibe/` does not exist
- **THEN** the command creates `.vibe/`, writes the skill files under `.vibe/skills/`, and prints a notice that `.vibe/` was created

### Requirement: oprim SHALL install workflow instructions for Mistral Vibe by appending to AGENTS.md
When the user selects Mistral Vibe during `oprim init` or `oprim update`, the system SHALL write a short oprim block to `AGENTS.md`, creating the file if it does not exist, delimited by `<!-- oprim:start -->` and `<!-- oprim:end -->`. The block SHALL name the installed oprim skills and where they live, and SHALL hold no workflow steps: the steps live in the skills (see `agent-skills`). Content outside the delimiters SHALL be left unchanged.

#### Scenario: First-time install
- **WHEN** Mistral Vibe is selected and `AGENTS.md` does not exist
- **THEN** the command creates `AGENTS.md` with the oprim block, which lists `oprim-why` (and `oprim-how` or `oprim-portfolio` when installed)

#### Scenario: Re-run replaces only the oprim block
- **WHEN** `AGENTS.md` already has user content and an oprim block
- **THEN** only the text between the delimiters is replaced, and the command reports `AGENTS.md` as written
