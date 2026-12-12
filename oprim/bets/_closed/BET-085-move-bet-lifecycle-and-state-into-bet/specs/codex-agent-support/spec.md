## MODIFIED Requirements

### Requirement: Codex installation SHALL inline all five oprim workflow instructions
The oprim section written to `AGENTS.md` SHALL contain self-contained prose instructions for all five oprim workflows: bet authoring, criteria authoring, PDR authoring, KPI review, and bet archiving. Instructions SHALL be sufficient to execute each workflow without invoking an external skill file.

#### Scenario: Bet authoring instructions present
- **WHEN** oprim is installed for Codex
- **THEN** `AGENTS.md` contains instructions for creating a bet in `oprim/bets/` including ID assignment, title validation, and `lane: backlog` / `rank` frontmatter

#### Scenario: All five workflows documented
- **WHEN** oprim is installed for Codex
- **THEN** `AGENTS.md` contains sections for bet, criteria, pdr, review, and archive workflows
