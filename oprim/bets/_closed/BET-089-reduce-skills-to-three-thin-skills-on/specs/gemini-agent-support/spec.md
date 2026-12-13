## MODIFIED Requirements

### Requirement: oprim SHALL install workflow instructions for Gemini CLI by appending to GEMINI.md
When the user selects Gemini CLI during `oprim init` or `oprim update`, the system SHALL write a short oprim block to `GEMINI.md`, creating the file if it does not exist, delimited by `<!-- oprim:start -->` and `<!-- oprim:end -->`. The block SHALL name the installed oprim skills and where they live, and SHALL hold no workflow steps: the steps live in the skills (see `agent-skills`). Content outside the delimiters SHALL be left unchanged.

#### Scenario: First-time install
- **WHEN** Gemini CLI is selected and `GEMINI.md` does not exist
- **THEN** the command creates `GEMINI.md` with the oprim block, which lists `oprim-why` (and `oprim-how` or `oprim-portfolio` when installed)

#### Scenario: Re-run replaces only the oprim block
- **WHEN** `GEMINI.md` already has user content and an oprim block
- **THEN** only the text between the delimiters is replaced, and the command reports `GEMINI.md` as written

## REMOVED Requirements

### Requirement: Gemini CLI installation SHALL inline all five oprim workflow instructions
