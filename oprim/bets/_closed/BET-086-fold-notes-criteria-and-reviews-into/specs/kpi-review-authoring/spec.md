## MODIFIED Requirements

### Requirement: The system SHALL provide the oprim-review skill to create KPI review artifacts
The system SHALL provide the `oprim-review` skill that appends a dated entry `### YYYY-MM-DD KPI review` under the `## Outcome` section of the bet's `bet.md` (creating the section if absent), pre-populated from the bet's `outcomes:` frontmatter with baseline and target values, and prompts the user for actual results. If the bet has a `measurements/run-YYYY-MM-DD.yaml`, the skill SHALL offer its actuals as defaults. No file under `oprim/reviews/` SHALL be written; earlier entries SHALL be left unchanged.

#### Scenario: Create a KPI review pre-filled from the outcomes block
- **WHEN** a user invokes the `oprim-review` skill with a bet ID whose frontmatter has an `outcomes:` block
- **THEN** a `### YYYY-MM-DD KPI review` entry is appended under `## Outcome` with a metric table of baseline and target values, and the user is prompted for each actual

#### Scenario: Create a KPI review without an outcomes block
- **WHEN** the `oprim-review` skill is invoked for a bet with no `outcomes:` block
- **THEN** the entry is appended with an empty metric table and the skill advises adding metrics manually or using the `oprim-criteria` skill first

#### Scenario: A second review keeps the first
- **WHEN** a bet already has a review entry under `## Outcome` and a new review is created
- **THEN** the new entry is appended after the existing one, which is unchanged

### Requirement: oprim-review SHALL include decision-quality follow-up actions
Each review entry SHALL contain an Actions checklist that includes entries to record the verdict (done or killed), update affected PDRs, and re-sequence impacted bets.

#### Scenario: Review entry contains standard follow-up actions
- **WHEN** a KPI review entry is created
- **THEN** it includes an Actions checklist with items for recording the verdict, updating PDRs, and re-sequencing impacted bets

## REMOVED Requirements

### Requirement: Post-review workflow SHALL update the bet decision with an Outcomes section
