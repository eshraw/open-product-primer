## MODIFIED Requirements

### Requirement: Objectives SHALL be first-class artifacts under oprim/objectives/
An objective SHALL be a file `oprim/objectives/OBJ-NNN-<slug>.md` with a `# OBJ-NNN: <title>` heading and `## Status` (`Active` | `Achieved` | `Dropped` | `Superseded by OBJ-MMM`), `## Period` (e.g. `2027-Q1`), `## Key results` and `## Rationale` sections, and no frontmatter.

#### Scenario: Objective file
- **WHEN** an objective is created for "Grow repeat purchases" in 2027-Q1
- **THEN** `oprim/objectives/OBJ-001-grow-repeat-purchases.md` exists
- **AND** it starts with `# OBJ-001:`, has no frontmatter block, and its `## Period` is `2027-Q1` and `## Status` is `Active`
