## ADDED Requirements

### Requirement: oprim-bet SHALL populate all required bet sections
The skill SHALL write a complete `bet.md` including the state frontmatter, decision date, owner, review date, why-now rationale, alternatives considered, expected outcomes and kill criteria. The body SHALL NOT contain a `- Decision:` line; lifecycle lives in `status` and timing in `lane`. After writing `bet.md`, the skill SHALL prompt the user to optionally scaffold a `discovery.md` in the same bet directory.

#### Scenario: Populate bet from user-provided rationale
- **WHEN** the user provides a bet title, why-now rationale, and expected outcomes
- **THEN** the resulting `bet.md` contains the frontmatter and all required sections with user-provided content and placeholder text for sections not yet specified

#### Scenario: User opts in to discovery scaffolding
- **WHEN** the bet is written and the user responds "y" to the discovery prompt
- **THEN** `oprim/bets/BET-NNN-<slug>/discovery.md` is created from the discovery template
- **AND** the skill reports both files as created

#### Scenario: User skips discovery scaffolding
- **WHEN** the bet is written and the user responds "n" or presses Enter at the discovery prompt
- **THEN** only `bet.md` is created
- **AND** no error or warning is shown

### Requirement: oprim-bet SHALL include a naming tip in the scaffolded bet.md template
The generated `bet.md` SHALL include an inline comment directly under the title heading showing the naming convention so it is visible when the file is first opened.

#### Scenario: Naming tip present in scaffolded file
- **WHEN** a new `bet.md` is created by the `oprim-bet` skill
- **THEN** the file contains a comment adjacent to the title heading showing the recommended naming format

## MODIFIED Requirements

### Requirement: The system SHALL provide the oprim-bet skill to scaffold new bet artifacts
The system SHALL provide the `oprim-bet` skill that creates a new bet directory `oprim/bets/BET-NNN-<slug>/` and writes a populated `bet.md` from the template, whose frontmatter places it on the board: `status: decided`, `lane: backlog`, `rank` = the highest backlog rank + 10 (10 if the backlog is empty), `blocked_by: []`. The slug SHALL be derived from the bet title in kebab-case. Creating a bet SHALL write no other file.

#### Scenario: Create a new bet with auto-assigned ID and slug
- **WHEN** a user invokes the `oprim-bet` skill with a bet title
- **THEN** the skill scans `oprim/bets/` and `oprim/bets/_closed/` for directories matching `BET-(\d+)` (with or without a trailing slug), assigns next = max + 1, derives a kebab-case slug, and creates `oprim/bets/BET-NNN-<slug>/bet.md` with backlog frontmatter
- **AND** no other file in `oprim/` is modified

#### Scenario: Create first bet in an empty bets directory
- **WHEN** `oprim/bets/` contains no BET directories (open or closed)
- **THEN** the skill assigns BET-001 with `lane: backlog` and `rank: 10`

#### Scenario: ID scanning handles both slug and non-slug directories
- **WHEN** `oprim/bets/` contains a mix of `BET-NNN/` and `BET-NNN-<slug>/` directories
- **THEN** the skill extracts the numeric part from both formats and computes max + 1 correctly, also accounting for IDs under `oprim/bets/_closed/`

## REMOVED Requirements

### Requirement: oprim-bet SHALL add the new bet to primer/sequence.yaml backlog

### Requirement: oprim-bet SHALL fill in OKF frontmatter when the workspace has opted in

### Requirement: oprim-bet SHALL populate all required bet-decision sections

### Requirement: oprim-bet SHALL include a naming tip in the scaffolded bet-decision.md template
