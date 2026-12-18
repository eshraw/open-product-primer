## Requirements

### Requirement: Sequencing board interaction SHALL be driven by the oprim-sequence skill
The `oprim-sequence` skill owns board reading, health computation, suggestion generation and move validation. It SHALL read the board from bet frontmatter and execute moves by editing `lane`/`rank` in the moved bet's `bet.md` only. The `sequence.md` command SHALL be a thin wrapper that invokes the skill.

#### Scenario: Sequence command invokes skill
- **WHEN** the user runs `/oprim:sequence`
- **THEN** the `oprim-sequence` skill is invoked and drives the interaction

#### Scenario: A move edits one file
- **WHEN** the user confirms a move of BET-090 from `later` to `next` in `/oprim:sequence`
- **THEN** only `oprim/bets/BET-090-…/bet.md` frontmatter is edited and no view file is regenerated

### Requirement: Each bet SHALL hold its own state in mandatory bet.md frontmatter
Every bet's `bet.md` SHALL begin with a YAML frontmatter block holding the bet's state: `status` (`exploring`, `decided`, `done` or `killed`), `lane` (`now`, `next`, `later` or `backlog`, required when `status` is `decided`), `rank` (an integer, required when `status` is `decided`; lower sorts first within a lane) and `blocked_by` (a list of `BET-NNN` or `<source>:BET-NNN` references, possibly empty). The frontmatter MAY also hold an `outcomes:` block (the bet's measurement contract); no other key is allowed. No other file SHALL store a bet's lane, order, dependencies, lifecycle or measurement contract. Only `decided` bets are on the board.

#### Scenario: A decided bet on the board
- **WHEN** `oprim/bets/BET-086-fold-notes/bet.md` starts with `status: decided`, `lane: next`, `rank: 10`, `blocked_by: [BET-085]`
- **THEN** BET-086 is in the `next` lane, sorted by rank 10, and blocked while BET-085 is open

#### Scenario: An exploring bet is open but off the board
- **WHEN** an open bet has `status: exploring` and no `lane`/`rank`
- **THEN** it is not in any lane, it counts toward no WIP limit, and it is still an open bet for ID scanning and `blocked_by` resolution

#### Scenario: A closed bet carries no lane
- **WHEN** a bet has `status: done` or `status: killed`
- **THEN** it is not on the board, and any `lane`/`rank` it still carries is ignored and reported as stale (non-required)

### Requirement: The sequencing board SHALL be computed from bet frontmatter, never stored
The board SHALL be derived on every read: open (`decided`) bets grouped by `lane` and sorted by `(rank, bet ID)`. `unlocks` SHALL be derived as the inverse of `blocked_by`. A `blocked_by` entry naming a closed bet SHALL count as satisfied. The system SHALL NOT write `oprim/sequence.yaml`, `oprim/sequence-view.md` or any other stored copy of the board.

#### Scenario: oprim status renders the computed board
- **WHEN** the user runs `oprim status`
- **THEN** each lane lists its open bets in `(rank, id)` order, read from `bet.md` frontmatter, with the WIP count against `sequencing.wip_limits.now` from `oprim/config.yaml`

#### Scenario: Equal ranks tie-break by ID
- **WHEN** BET-090 and BET-089 are both `lane: later`, `rank: 30`
- **THEN** BET-089 is listed before BET-090

#### Scenario: Dependency on a closed bet is satisfied
- **WHEN** BET-087 has `blocked_by: [BET-084]` and BET-084 is in `oprim/bets/_closed/`
- **THEN** BET-087 is shown as not blocked and no dangling-reference warning is emitted

### Requirement: Reprioritizing a bet SHALL edit only that bet's file
Ranks SHALL be sparse integers: tooling SHALL assign multiples of 10 when it creates or migrates bets, and moving a bet between two others SHALL pick a free integer between their ranks. Moving or reordering a bet SHALL NOT require editing any other bet's file, except when no free integer exists, where the tool SHALL renumber that lane only after telling the user.

#### Scenario: Insert between two bets
- **WHEN** a lane holds ranks 10 and 20 and the user moves BET-093 between them
- **THEN** only BET-093's `bet.md` changes, to `rank: 15` (or another free integer between 10 and 20)

#### Scenario: Move to another lane
- **WHEN** the user moves BET-093 from `later` to the top of `next`, whose lowest rank is 10
- **THEN** only BET-093's `bet.md` changes, to `lane: next` and a rank below 10 (e.g. `5`)
