## Requirements

### Requirement: The oprim CLI SHALL provide a `list` command that enumerates oprim artifacts by type
`oprim list` gives scriptable access to bets and decisions without parsing their underlying YAML/markdown files directly. Exploring bets are bets: they are listed with `--bets`, with status `exploring`. There is no `--notes` flag.

#### Scenario: List bets in human-readable form
- **GIVEN** bets exist under `oprim/bets/` and `oprim/bets/_closed/`
- **WHEN** the user runs `oprim list --bets`
- **THEN** oprim prints a human-readable table of bet id, title, and status (`exploring`, `decided`, `done` or `killed`) for each bet

#### Scenario: List filtered by artifact type
- **GIVEN** PDRs exist under `oprim/decisions/`
- **WHEN** the user runs `oprim list --decisions`
- **THEN** oprim lists only decisions
- **AND** combining flags (`--bets --decisions`) lists both types

#### Scenario: Default to bets when no type flag is given
- **WHEN** the user runs `oprim list` with no type flag
- **THEN** oprim lists bets, the same as `oprim list --bets`

#### Scenario: List as JSON
- **WHEN** the user runs `oprim list --bets --json`
- **THEN** oprim prints a JSON object with a `bets` array of `{ id, title, status, path }` entries to stdout
- **AND** no human-readable text is mixed into the output

### Requirement: The oprim CLI SHALL provide a `show` command that displays a single artifact resolved by ID
`oprim show <ID>` dispatches by ID prefix (`BET-`, `PDR-`) so a single command can resolve any addressable oprim artifact. A `NOTE-` ID SHALL be reported as no longer supported, pointing at `oprim migrate`.

#### Scenario: Show a bet by ID
- **WHEN** the user runs `oprim show BET-030`
- **THEN** oprim resolves the bet directory and prints its frontmatter status, links, and file path in human-readable form

#### Scenario: Show a decision by ID
- **WHEN** the user runs `oprim show PDR-005`
- **THEN** oprim resolves the matching file and prints that artifact's content and metadata

#### Scenario: Show a NOTE ID
- **WHEN** the user runs `oprim show NOTE-012`
- **THEN** oprim reports that notes are now exploring bets, suggests `oprim migrate`, and exits non-zero

#### Scenario: Show as JSON
- **WHEN** the user runs `oprim show BET-030 --json`
- **THEN** oprim prints a JSON object with `type`, `id`, `path`, artifact-specific fields, and `content` (the raw markdown)

#### Scenario: Unresolvable ID
- **GIVEN** no artifact matches the given ID
- **WHEN** the user runs `oprim show BET-999`
- **THEN** oprim reports that the ID was not found and exits with a non-zero status code

### Requirement: The oprim CLI SHALL provide a `status` command that reports sequencing board state
`oprim status` exposes the board computed from open bets' `bet.md` frontmatter (grouped by `lane`, ordered by `rank` then ID) as a scriptable read-only view.

#### Scenario: Human-readable board status
- **WHEN** the user runs `oprim status`
- **THEN** oprim prints the now/next/later/backlog lanes and current WIP limit usage

#### Scenario: JSON board status
- **WHEN** the user runs `oprim status --json`
- **THEN** oprim prints a JSON object containing `wip_limits`, `now`, `next`, `later`, and `backlog`, where each lane lists its bets in board order with `id`, `title`, `rank`, `blocked_by` and `blocked`
