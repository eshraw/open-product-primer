## Requirements

### Requirement: oprim SHALL detect a Codex environment by checking for AGENTS.md
The system SHALL treat `AGENTS.md` present at the project root as a Codex environment indicator and SHALL return `'codex'` from `detectAvailableAgents()` when that file exists.

#### Scenario: AGENTS.md present at project root
- **WHEN** `AGENTS.md` exists at the repository root
- **THEN** `detectAvailableAgents()` includes `'codex'` in the returned list

#### Scenario: AGENTS.md absent
- **WHEN** no `AGENTS.md` file exists at the repository root
- **THEN** `detectAvailableAgents()` does not include `'codex'` in the returned list

### Requirement: oprim SHALL install workflow instructions for Codex by appending to AGENTS.md
When the user selects Codex during `oprim init` or `oprim update`, the system SHALL write a short oprim block to `AGENTS.md`, creating the file if it does not exist, delimited by `<!-- oprim:start -->` and `<!-- oprim:end -->`. The block SHALL name the installed oprim skills and where they live, and SHALL hold no workflow steps: the steps live in the skills (see `agent-skills`). Content outside the delimiters SHALL be left unchanged.

#### Scenario: First-time install
- **WHEN** Codex is selected and `AGENTS.md` does not exist
- **THEN** the command creates `AGENTS.md` with the oprim block, which lists `oprim-why` (and `oprim-how` or `oprim-portfolio` when installed)

#### Scenario: Re-run replaces only the oprim block
- **WHEN** `AGENTS.md` already has user content and an oprim block
- **THEN** only the text between the delimiters is replaced, and the command reports `AGENTS.md` as written
