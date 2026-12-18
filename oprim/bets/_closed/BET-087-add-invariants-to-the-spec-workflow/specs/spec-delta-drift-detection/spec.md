## ADDED Requirements

### Requirement: validate SHALL flag MODIFIED/REMOVED invariants whose ID is not in current truth
For every `### Rule:` block under `## MODIFIED Requirements` or `## REMOVED Requirements` in an open bet's delta, `oprim validate` SHALL report a required failing check when `oprim/specs/<capability>/spec.md` has no invariant with the same INV ID.

#### Scenario: Modified invariant that does not exist
- **WHEN** `oprim validate` runs and BET-010's delta modifies `INV-FOO-09`, which current truth for `foo` does not hold
- **THEN** it reports a required failing check `spec-delta: BET-010's MODIFIED invariant "INV-FOO-09" in foo no longer matches current truth`
