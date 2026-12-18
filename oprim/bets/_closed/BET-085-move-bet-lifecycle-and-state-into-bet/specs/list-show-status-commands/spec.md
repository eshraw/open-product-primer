## MODIFIED Requirements

### Requirement: The oprim CLI SHALL provide a `list` command that enumerates oprim artifacts by type
`oprim list` gives scriptable access to bets, decisions, and notes without parsing their underlying YAML/markdown files directly.

#### Scenario: List bets in human-readable form
- **GIVEN** bets exist under `oprim/bets/` and `oprim/bets/_closed/`
- **WHEN** the user runs `oprim list --bets`
- **THEN** oprim prints a human-readable table of bet id, title, and status for each bet

#### Scenario: List filtered by artifact type
- **GIVEN** PDRs exist under `oprim/decisions/` and notes exist under `oprim/notes/`
- **WHEN** the user runs `oprim list --decisions` or `oprim list --notes`
- **THEN** oprim lists only the requested artifact type
- **AND** combining flags (e.g. `--bets --decisions`) lists both types

#### Scenario: Default to bets when no type flag is given
- **WHEN** the user runs `oprim list` with no type flag
- **THEN** oprim lists bets, the same as `oprim list --bets`

#### Scenario: List as JSON
- **WHEN** the user runs `oprim list --bets --json`
- **THEN** oprim prints a JSON object with a `bets` array of `{ id, title, status, path }` entries to stdout
- **AND** no human-readable text is mixed into the output

### Requirement: The oprim CLI SHALL provide a `status` command that reports sequencing board state
`oprim status` exposes the board computed from open bets' `bet.md` frontmatter (grouped by `lane`, ordered by `rank` then ID) as a scriptable read-only view.

#### Scenario: Human-readable board status
- **WHEN** the user runs `oprim status`
- **THEN** oprim prints the now/next/later/backlog lanes and current WIP limit usage

#### Scenario: JSON board status
- **WHEN** the user runs `oprim status --json`
- **THEN** oprim prints a JSON object containing `wip_limits`, `now`, `next`, `later`, and `backlog`, where each lane lists its bets in board order with `id`, `title`, `rank`, `blocked_by` and `blocked`
