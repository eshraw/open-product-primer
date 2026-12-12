## ADDED Requirements

### Requirement: validate SHALL surface open bets that touch the same invariant
Two open bets whose deltas for the same capability both hold a `### Rule:` block with the same INV ID (in any of ADDED/MODIFIED/REMOVED) SHALL be reported by `oprim validate` as a cross-bet conflict, the same way as overlapping requirement headers.

#### Scenario: Two bets modify one invariant
- **WHEN** `oprim validate` runs and BET-009 and BET-010 both modify `INV-FOO-01` in `foo`
- **THEN** it reports a conflict naming both bets, `foo` and `INV-FOO-01`
