## MODIFIED Requirements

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
