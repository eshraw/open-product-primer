## ADDED Requirements

### Requirement: oprim SHALL organize open bets under oprim/bets/ and closed bets under oprim/bets/_closed/
Open bets SHALL live directly under `oprim/bets/BET-NNN-<slug>/` and closed bets (`status: done` or `killed`) under `oprim/bets/_closed/BET-NNN-<slug>/`. There SHALL be no `pending/` or `archived/` directory. The folder SHALL agree with `status`; `oprim doctor`/`oprim validate` SHALL report a disagreement as a required failure.

#### Scenario: List open bets
- **WHEN** a user runs `ls oprim/bets/`
- **THEN** every `BET-…` entry is an open bet, and `_closed/` is the only other entry

#### Scenario: Status and folder disagree
- **WHEN** `oprim/bets/BET-050-…/bet.md` says `status: done` but is not under `_closed/`
- **THEN** `oprim validate` reports a required failure naming BET-050 and exits non-zero

### Requirement: Bet ID scanning SHALL span both oprim/bets/ and oprim/bets/_closed/
Any skill or tool that computes the next bet ID, or resolves a bare bet ID to its directory, SHALL scan both `oprim/bets/` and `oprim/bets/_closed/` for directories matching `BET-(\d+)` (with or without a trailing slug). `oprim doctor`/`oprim validate` SHALL report two directories with the same ID as a required failure.

#### Scenario: Next bet ID computed across open and closed bets
- **WHEN** `oprim/bets/` holds `BET-030-…` and `BET-031-…`, and `oprim/bets/_closed/` holds up to `BET-029`
- **THEN** the next assigned bet ID is `BET-032`

#### Scenario: Resolve a bare bet ID
- **WHEN** a skill is invoked with `BET-030` and the matching directory is `oprim/bets/BET-030-add-list-show-and-status-json-commands/`
- **THEN** the skill resolves to that directory; `BET-03` never matches `BET-030`

## REMOVED Requirements

### Requirement: oprim SHALL organize not-yet-archived bets under oprim/bets/pending/

### Requirement: Bet ID scanning SHALL span both oprim/bets/pending/ and oprim/bets/archived/
