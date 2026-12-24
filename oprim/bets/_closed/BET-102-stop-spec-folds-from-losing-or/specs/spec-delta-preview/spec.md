## ADDED Requirements

### Requirement: The preview SHALL show what closing the bet would drop or refuse
`oprim validate --diff <BET-ID>` SHALL print every note of the fold below the affected capability's preview. When the fold refuses, or a MODIFIED or REMOVED block has no match in current truth, it SHALL print the reason and exit non-zero.

#### Scenario: Dropped section named
- **WHEN** `oprim validate --diff BET-030` runs and BET-030's delta for the existing capability `checkout` has an `## Open questions` section
- **THEN** a note below the `checkout` preview names `Open questions`

#### Scenario: Unmatched MODIFIED requirement
- **WHEN** `oprim validate --diff BET-030` runs and its delta modifies a requirement that `checkout` does not hold
- **THEN** the output names the requirement, and the exit code is non-zero
