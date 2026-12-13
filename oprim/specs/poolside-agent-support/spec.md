## Requirements

### Requirement: oprim SHALL detect a Poolside environment by checking for a .poolside/ directory
The system SHALL treat a `.poolside/` directory present at the project root as a Poolside environment indicator and SHALL return `'poolside'` from `detectAvailableAgents()` when that directory exists.

#### Scenario: .poolside/ directory present at project root
- **WHEN** a `.poolside/` directory exists at the repository root
- **THEN** `detectAvailableAgents()` includes `'poolside'` in the returned list

#### Scenario: .poolside/ directory absent
- **WHEN** no `.poolside/` directory exists at the repository root
- **THEN** `detectAvailableAgents()` does not include `'poolside'` in the returned list

### Requirement: oprim SHALL install native skill files for Poolside under .poolside/skills/
When the user selects Poolside during `oprim init` or `oprim update`, the system SHALL write oprim skill files to `.poolside/skills/<name>/SKILL.md` for all six oprim workflows: pdr, bet, criteria, review, archive, sequence.

#### Scenario: Skills written to .poolside/skills/
- **WHEN** Poolside is selected and `.poolside/` exists
- **THEN** the command writes six `SKILL.md` files under `.poolside/skills/`, one per oprim workflow
- **AND** each file follows the agentskills.io SKILL.md format with YAML frontmatter and Markdown instructions

#### Scenario: Install reports what was written
- **WHEN** Poolside installation completes
- **THEN** the command prints a confirmation line for each `.poolside/skills/<name>/SKILL.md` file written

### Requirement: oprim SHALL create the .poolside/ directory during install if it does not exist
When the user selects Poolside and `.poolside/` is absent, the system SHALL create the directory before writing skill files and SHALL emit a notice that the directory was created.

#### Scenario: .poolside/ created when absent
- **WHEN** Poolside is selected and `.poolside/` does not exist
- **THEN** the command creates `.poolside/`, writes the six skill files under `.poolside/skills/`, and prints a notice that `.poolside/` was created

### Requirement: oprim SHALL install workflow instructions for Poolside by appending to AGENTS.md
When the user selects Poolside during `oprim init` or `oprim update`, the system SHALL write a short oprim block to `AGENTS.md`, creating the file if it does not exist, delimited by `<!-- oprim:start -->` and `<!-- oprim:end -->`. The block SHALL name the installed oprim skills and where they live, and SHALL hold no workflow steps: the steps live in the skills (see `agent-skills`). Content outside the delimiters SHALL be left unchanged.

#### Scenario: First-time install
- **WHEN** Poolside is selected and `AGENTS.md` does not exist
- **THEN** the command creates `AGENTS.md` with the oprim block, which lists `oprim-why` (and `oprim-how` or `oprim-portfolio` when installed)

#### Scenario: Re-run replaces only the oprim block
- **WHEN** `AGENTS.md` already has user content and an oprim block
- **THEN** only the text between the delimiters is replaced, and the command reports `AGENTS.md` as written
