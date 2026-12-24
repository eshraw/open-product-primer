## ADDED Requirements

### Requirement: validate SHALL reject duplicate requirements
Two `### Requirement:` blocks with the same identity in one current-truth file or one delta file SHALL be a required failing check, except one under REMOVED and one under ADDED in the same delta. For a duplicate ID, the check's note SHALL say to give one requirement a new ID, or to reword a header that only looks like it starts with one.

#### Scenario: Same requirement ID twice in a capability
- **WHEN** `oprim validate` runs and `oprim/specs/search/spec.md` holds two requirements starting with `SEA-01`
- **THEN** it reports a required failing check naming `search` and `SEA-01`

#### Scenario: Same ID in two capabilities
- **WHEN** `oprim validate` runs and `search` and `export` each hold one requirement starting with `GEN-01`
- **THEN** no duplicate check failure is reported

### Requirement: validate SHALL reject delta requirements the fold cannot place
A `### Requirement:` or `### Rule:` line in an open bet's delta that sits outside `## ADDED/MODIFIED/REMOVED Requirements` SHALL be a required failing check naming the bet, the capability and the header.

#### Scenario: Misspelled delta heading
- **WHEN** `oprim validate` runs and BET-010's delta for `foo` has a requirement under `## Added Requirements`
- **THEN** it reports a required failing check naming BET-010, `foo` and that requirement
