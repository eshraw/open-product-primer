## Requirements

### Requirement: validate SHALL flag MODIFIED/REMOVED delta requirements whose header no longer matches current truth
For each active bet's `specs/<capability>/spec.md` delta, for every `### Requirement:` header under a `## MODIFIED Requirements` or `## REMOVED Requirements` section, `oprim validate` SHALL check whether `oprim/specs/<capability>/spec.md` holds a requirement with the same identity: the same ID when the header starts with one, otherwise the same header text (whitespace-insensitive). If no match is found, validate SHALL emit a failing check.

#### Scenario: MODIFIED requirement header no longer matches current truth
- **WHEN** `oprim validate` runs and a bet's delta has `## MODIFIED Requirements` with `### Requirement: The system SHALL do X` but `oprim/specs/<capability>/spec.md` has no requirement with matching header text
- **THEN** validate reports a failing check: `spec-delta: BET-NNN's MODIFIED requirement "The system SHALL do X" in <capability> no longer matches current truth`

#### Scenario: REMOVED requirement header no longer matches current truth
- **WHEN** `oprim validate` runs and a bet's delta has `## REMOVED Requirements` with a header that has no match in `oprim/specs/<capability>/spec.md`
- **THEN** validate reports a failing check identifying the bet, capability, and requirement header

#### Scenario: MODIFIED/REMOVED requirement header matches current truth
- **WHEN** `oprim validate` runs and every MODIFIED/REMOVED requirement header in a bet's delta has a whitespace-insensitive match in current truth
- **THEN** no drift check failure is reported for that bet's delta

#### Scenario: Reworded requirement with a known ID
- **WHEN** `oprim validate` runs, a delta modifies `SEA-01 Search SHALL ignore case and accents`, and current truth holds `SEA-01 Search SHALL ignore case`
- **THEN** no drift check failure is reported for that requirement

#### Scenario: New ADDED requirements are not drift
- **WHEN** `oprim validate` runs and a bet's delta has `## ADDED Requirements` with a header that does not appear in current truth
- **THEN** no drift check failure is reported for that requirement, since ADDED requirements are expected to be new

### Requirement: validate SHALL flag MODIFIED/REMOVED invariants whose ID is not in current truth
For every `### Rule:` block under `## MODIFIED Requirements` or `## REMOVED Requirements` in an open bet's delta, `oprim validate` SHALL report a required failing check when `oprim/specs/<capability>/spec.md` has no invariant with the same INV ID.

#### Scenario: Modified invariant that does not exist
- **WHEN** `oprim validate` runs and BET-010's delta modifies `INV-FOO-09`, which current truth for `foo` does not hold
- **THEN** it reports a required failing check `spec-delta: BET-010's MODIFIED invariant "INV-FOO-09" in foo no longer matches current truth`

### Requirement: validate SHALL flag ADDED blocks that already exist in current truth
For every requirement or invariant under `## ADDED Requirements` in an open bet's delta, `oprim validate` SHALL report a required failing check when `oprim/specs/<capability>/spec.md` already holds a block with the same identity, unless the same delta REMOVEs it.

#### Scenario: ADDED requirement reuses an ID
- **WHEN** `oprim validate` runs, `search` holds `SEA-01 Search SHALL ignore case`, and BET-010's delta adds `SEA-01 Search SHALL rank by date`
- **THEN** it reports a required failing check naming BET-010, `search` and the ADDED header
