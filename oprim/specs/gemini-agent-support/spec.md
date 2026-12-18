## Requirements

### Requirement: oprim SHALL detect a Gemini CLI environment by checking for GEMINI.md
The system SHALL treat `GEMINI.md` present at the project root as a Gemini CLI environment indicator and SHALL return `'gemini'` from `detectAvailableAgents()` when that file exists.

#### Scenario: GEMINI.md present at project root
- **WHEN** `GEMINI.md` exists at the repository root
- **THEN** `detectAvailableAgents()` includes `'gemini'` in the returned list

#### Scenario: GEMINI.md absent
- **WHEN** no `GEMINI.md` file exists at the repository root
- **THEN** `detectAvailableAgents()` does not include `'gemini'` in the returned list

### Requirement: oprim SHALL install workflow instructions for Gemini CLI by appending to GEMINI.md
When the user selects Gemini CLI during `oprim init` or `oprim update`, the system SHALL write a short oprim block to `GEMINI.md`, creating the file if it does not exist, delimited by `<!-- oprim:start -->` and `<!-- oprim:end -->`. The block SHALL name the installed oprim skills and where they live, and SHALL hold no workflow steps: the steps live in the skills (see `agent-skills`). Content outside the delimiters SHALL be left unchanged.

#### Scenario: First-time install
- **WHEN** Gemini CLI is selected and `GEMINI.md` does not exist
- **THEN** the command creates `GEMINI.md` with the oprim block, which lists `oprim-why` (and `oprim-how` or `oprim-portfolio` when installed)

#### Scenario: Re-run replaces only the oprim block
- **WHEN** `GEMINI.md` already has user content and an oprim block
- **THEN** only the text between the delimiters is replaced, and the command reports `GEMINI.md` as written
