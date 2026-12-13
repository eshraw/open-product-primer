## MODIFIED Requirements

### Requirement: The oprim CLI SHALL provide a `status` command that reports sequencing board state
`oprim status` SHALL compute the board from open bets' `bet.md` frontmatter (grouped by `lane`, ordered by `rank` then ID) and print, with no agent involvement: WIP usage; each lane with every bet's ID, title, door type and risk profile (now and next only) and its open blockers; an `EXPLORING` section; and a `HYGIENE` section listing open bets whose `Review date` is before today and bets in the now or next lane with no `outcomes:` block (later and backlog bets are not flagged: they need outcomes only once they are in flight). Sections with no entries are omitted. Bet rows are plain text, so piped output needs no ANSI stripping. `today` is injected so output is deterministic. `oprim status <ID>` SHALL print one bet or PDR, resolved by ID among open and closed bets, as `show` did. Neither form writes a file.

#### Scenario: Human-readable board status
- **WHEN** the user runs `oprim status`
- **THEN** oprim prints WIP usage, the now/next/later/backlog lanes, then `EXPLORING` and `HYGIENE` when they have entries

#### Scenario: Overdue review and missing outcome
- **GIVEN** BET-010 is in the now lane with `Review date: 2026-01-01` and no `outcomes:` block, and today is 2026-02-01
- **WHEN** the user runs `oprim status`
- **THEN** `HYGIENE` lists `BET-010 review overdue (2026-01-01)` and `BET-010 no outcomes`

#### Scenario: Backlog bet without outcomes is not flagged
- **GIVEN** BET-011 is in the backlog lane with no `outcomes:` block
- **WHEN** the user runs `oprim status`
- **THEN** `HYGIENE` does not list `BET-011 no outcomes`

#### Scenario: JSON board status
- **WHEN** the user runs `oprim status --json`
- **THEN** oprim prints a JSON object with `wip_limits`, `now`, `next`, `later`, `backlog`, `exploring` and `hygiene`; each lane lists its bets in board order with `id`, `title`, `rank`, `blocked_by` and `blocked`

#### Scenario: One artifact by ID
- **WHEN** the user runs `oprim status BET-030` or `oprim status PDR-002`
- **THEN** oprim prints that artifact's ID, type, path, key fields and content; `--json` prints the same as one object

#### Scenario: Unresolvable ID
- **WHEN** the user runs `oprim status BET-999` and no bet or PDR matches
- **THEN** oprim reports that the ID was not found and exits with code 1

#### Scenario: No workspace
- **WHEN** `oprim/` does not exist
- **THEN** oprim prints "No oprim/ workspace found — run 'oprim init' first" and exits with code 1

## REMOVED Requirements

### Requirement: The oprim CLI SHALL provide a `list` command that enumerates oprim artifacts by type

### Requirement: The oprim CLI SHALL provide a `show` command that displays a single artifact resolved by ID
