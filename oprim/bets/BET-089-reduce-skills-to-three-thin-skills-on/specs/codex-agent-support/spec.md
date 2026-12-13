## MODIFIED Requirements

### Requirement: oprim SHALL install workflow instructions for Codex by appending to AGENTS.md
When the user selects Codex during `oprim init` or `oprim update`, the system SHALL write a short oprim block to `AGENTS.md`, creating the file if it does not exist, delimited by `<!-- oprim:start -->` and `<!-- oprim:end -->`. The block SHALL name the installed oprim skills and where they live, and SHALL hold no workflow steps: the steps live in the skills (see `agent-skills`). Content outside the delimiters SHALL be left unchanged.

#### Scenario: First-time install
- **WHEN** Codex is selected and `AGENTS.md` does not exist
- **THEN** the command creates `AGENTS.md` with the oprim block, which lists `oprim-why` (and `oprim-how` or `oprim-portfolio` when installed)

#### Scenario: Re-run replaces only the oprim block
- **WHEN** `AGENTS.md` already has user content and an oprim block
- **THEN** only the text between the delimiters is replaced, and the command reports `AGENTS.md` as written

## REMOVED Requirements

### Requirement: Codex installation SHALL inline all five oprim workflow instructions
