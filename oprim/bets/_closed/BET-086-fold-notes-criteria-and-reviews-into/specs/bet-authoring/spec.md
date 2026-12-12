## ADDED Requirements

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

## MODIFIED Requirements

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
