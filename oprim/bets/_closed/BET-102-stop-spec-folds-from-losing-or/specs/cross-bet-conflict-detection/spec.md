## MODIFIED Requirements

### Requirement: validate SHALL surface overlapping requirement headers across active bets on demand
The system SHALL provide a way to check, across all active bet directories under `oprim/bets/` (excluding `_closed/`), whether two or more bets' `specs/<capability>/spec.md` deltas contain a `### Requirement:` for the same capability with the same identity (the same ID when the header starts with one, otherwise the same header text, whitespace-insensitive), without requiring any bet to be in the process of archiving.

#### Scenario: Two active bets overlap on the same requirement
- **WHEN** `oprim validate` runs and `BET-009` and `BET-010` both have a delta for capability `foo` containing a `### Requirement:` header with matching text
- **THEN** validate reports a failing check identifying both bet IDs, the capability, and the overlapping requirement header

#### Scenario: Two active bets reword the same ID differently
- **WHEN** `oprim validate` runs, `BET-009` modifies `SEA-01 Search SHALL ignore case and accents`, and `BET-010` modifies `SEA-01 Search SHALL ignore case and width`
- **THEN** validate reports a failing check naming both bets, the capability and the `SEA-01` requirement

#### Scenario: No overlap among active bets
- **WHEN** `oprim validate` runs and no two active bets' deltas share a requirement identity for the same capability
- **THEN** no overlap check failure is reported

#### Scenario: Overlap check runs independent of archiving
- **WHEN** `oprim validate` is run at any time, with no bet currently being archived
- **THEN** the overlap check still executes and reports any overlaps found among all currently active bets
