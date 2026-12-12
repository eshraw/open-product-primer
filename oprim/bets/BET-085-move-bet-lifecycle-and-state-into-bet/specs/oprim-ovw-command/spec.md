## ADDED Requirements

### Requirement: `oprim ovw` SHALL print the computed board without agent involvement
The system SHALL provide an `ovw` subcommand that computes the board from open bets' `bet.md` frontmatter and prints it grouped by lane (now / next / later / backlog) directly to stdout. No LLM call, no agent invocation, and no file writes SHALL occur.

#### Scenario: Board displayed with lanes
- **WHEN** a user runs `oprim ovw` in a project with open bets on the board
- **THEN** the terminal prints each lane (now, next, later, backlog) as a labelled section
- **AND** each bet is listed with its ID and title under its assigned lane
- **AND** no file in the project is modified

#### Scenario: No oprim workspace found
- **WHEN** a user runs `oprim ovw` and `oprim/` does not exist
- **THEN** the command exits with a non-zero code and prints a clear error: "No oprim/ workspace found — run 'oprim init' first"

#### Scenario: Empty board
- **WHEN** the workspace exists but no open bet is on the board
- **THEN** the command prints each lane header with "(empty)" and exits with code 0

## MODIFIED Requirements

### Requirement: `oprim ovw` SHALL show door type and risk profile inline for now and next bets
For each bet in the `now` or `next` lane, the command SHALL read the corresponding `bet.md` and display door type and risk ratings inline. Bets in `later` and `backlog` SHALL show title only.

#### Scenario: In-flight bet with complete risk profile
- **WHEN** a bet in `now` has a readable `bet.md` with door type and all four risk ratings
- **THEN** the output line shows: `BET-NNN  Title  [2-way | value:L usability:L feasibility:L viability:L]`

#### Scenario: In-flight bet with missing risk profile
- **WHEN** a bet in `now` has no readable `bet.md` or missing risk sections
- **THEN** the output line shows: `BET-NNN  Title  [risk: unknown]`

#### Scenario: Later or backlog bet shows title only
- **WHEN** a bet is in the `later` or `backlog` lane
- **THEN** only `BET-NNN  Title` is printed — no risk metadata

### Requirement: `oprim ovw` SHALL show blocked-by relationships inline
For each bet that has a non-empty `blocked_by` list in its frontmatter, the command SHALL display the blockers inline on the same row as the bet entry, appended after any risk metadata.

#### Scenario: Blocked bet shows its blockers
- **WHEN** a bet in any lane has `blocked_by: [BET-XXX]`
- **THEN** the output line includes `[blocked by: BET-XXX]`

#### Scenario: Unblocked bet shows no blocker annotation
- **WHEN** a bet has an empty `blocked_by` list
- **THEN** no blocker annotation appears on its output line

## REMOVED Requirements

### Requirement: `oprim ovw` SHALL print board state from sequence.yaml without agent involvement
