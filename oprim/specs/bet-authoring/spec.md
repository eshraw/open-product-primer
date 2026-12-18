## Requirements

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

### Requirement: oprim-bet SHALL support optional PDR linking at creation time
The skill SHALL accept one or more existing PDR IDs to link at creation, populating the `PDRs` field in the bet-decision Links section.

#### Scenario: Link PDRs during bet creation
- **WHEN** the user specifies PDR IDs when creating a bet
- **THEN** the bet-decision Links section references those PDR IDs

### Requirement: oprim-bet SHALL display a naming convention before prompting for the title
Before asking the user for a bet title, the skill SHALL display a brief naming convention guide with a good and bad example so the user can write a clear title from the start.

#### Scenario: Naming convention shown before title prompt
- **WHEN** the user invokes the `oprim-bet` skill
- **THEN** the skill displays a naming tip (e.g., "Good: 'Improve bet naming for scannability' / Bad: 'Naming'") before asking for the title

### Requirement: oprim-bet SHALL warn when a bet title is too short to be self-explanatory
The skill SHALL check the provided title and, if it is fewer than 4 words or fewer than 25 characters, show a soft warning with a reformulation suggestion. The user MAY proceed with the original title.

#### Scenario: Short title triggers a soft warning
- **WHEN** the user provides a title with fewer than 4 words or fewer than 25 characters
- **THEN** the skill shows a warning message noting the title may be too vague, suggests a reformulated example, and prompts the user to confirm or revise

#### Scenario: Short title accepted after confirmation
- **WHEN** the user confirms they want to keep a short title after seeing the warning
- **THEN** the skill proceeds with the original title and creates the bet normally

#### Scenario: Title meeting the convention proceeds without warning
- **WHEN** the user provides a title with 4 or more words and 25 or more characters
- **THEN** the skill creates the bet without showing any warning

### Requirement: oprim-bet SHALL display a context block defining a bet before prompting for a title
Before showing the naming convention tip and before asking for a title, the `oprim-bet` skill SHALL display a brief context block (1–2 sentences) that defines what a bet is in functional, plain-language terms. The context block SHALL describe what the user is about to capture so they can act without prior knowledge of product methodology.

#### Scenario: Context block shown before any prompt
- **WHEN** the user invokes the `oprim-bet` skill
- **THEN** the first output is a context block defining what a bet is, before the naming tip and before any input prompt

#### Scenario: Context block uses plain language
- **WHEN** the context block is rendered
- **THEN** it does not require familiarity with Shape Up, PDRs, or structured product methodology to understand — a developer reading it for the first time can proceed confidently

#### Scenario: Context block precedes existing naming convention tip
- **WHEN** the user invokes the `oprim-bet` skill
- **THEN** the context block appears before the naming convention tip (not after), so concept precedes convention

### Requirement: oprim-bet SHALL populate all required bet sections
The skill SHALL write a complete `bet.md` including the state frontmatter, decision date, owner, review date, why-now rationale, alternatives considered, expected outcomes, kill criteria and an empty `## Outcome` section (filled by KPI reviews later). For an exploring bet, only the title and why-now are required (see the exploring-bet requirement). The body SHALL NOT contain a `- Decision:` line; lifecycle lives in `status` and timing in `lane`. After writing `bet.md`, the skill SHALL prompt the user to optionally scaffold a `discovery.md` in the same bet directory.

#### Scenario: Populate bet from user-provided rationale
- **WHEN** the user provides a bet title, why-now rationale, and expected outcomes
- **THEN** the resulting `bet.md` contains the frontmatter and all required sections with user-provided content and placeholder text for sections not yet specified
- **AND** it ends with an empty `## Outcome` section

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

### Requirement: oprim-bet SHALL support capturing an idea as an exploring bet
The `oprim-bet` skill SHALL offer to create a bet with `status: exploring`, which replaces the atomic note. An exploring bet SHALL carry no `lane` or `rank`, and SHALL require only a title and a `## Why now` body; `Alternatives considered`, `Expected outcomes` and `Kill criteria / rollback trigger` MAY stay as template placeholders. It gets a normal `BET-NNN` ID and directory and writes no other file.

#### Scenario: Capture a rough idea
- **WHEN** a user invokes `oprim-bet` and chooses to capture an idea rather than a decision
- **THEN** `oprim/bets/BET-NNN-<slug>/bet.md` is created with frontmatter `status: exploring` and `blocked_by: []`, and no `lane` or `rank`
- **AND** only the title and `## Why now` are filled in; the other sections keep their placeholders

#### Scenario: Exploring bets share the BET ID sequence
- **WHEN** the highest existing ID across `oprim/bets/` and `oprim/bets/_closed/` is BET-096
- **THEN** a new exploring bet is BET-097, the same as a decided one would be

### Requirement: Moving an exploring bet to decided SHALL require a kill criterion and a place on the board
A bet SHALL move from `status: exploring` to `status: decided` only when its `## Kill criteria / rollback trigger` section holds a non-placeholder entry; the same edit SHALL add `lane` and an integer `rank`. The skill making the move SHALL refuse while the kill criterion is a placeholder, and say which section to fill in.

#### Scenario: Decide an exploring bet with a kill criterion
- **GIVEN** BET-097 has `status: exploring` and a filled-in kill criterion
- **WHEN** the user decides it into the backlog
- **THEN** its frontmatter becomes `status: decided`, `lane: backlog`, `rank: <highest backlog rank + 10>`

#### Scenario: Refuse to decide without a kill criterion
- **GIVEN** BET-097 has `status: exploring` and its kill-criteria section is still the template placeholder
- **WHEN** the user asks to decide it
- **THEN** the skill refuses, names the `## Kill criteria / rollback trigger` section, and leaves the file unchanged

### Requirement: Throwaway capture MAY go to an optional oprim/inbox.md
A workspace MAY keep `oprim/inbox.md` as a plain markdown list for thoughts not yet worth a bet. It SHALL have no frontmatter, no IDs and no schema, and no oprim check SHALL read or validate it.

#### Scenario: Inbox is ignored by checks
- **WHEN** `oprim/inbox.md` contains arbitrary text and `oprim validate` runs
- **THEN** no check reads the file, and its contents never cause a failure
