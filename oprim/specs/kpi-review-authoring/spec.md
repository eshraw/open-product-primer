## Requirements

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

### Requirement: oprim-review SHALL set metric status based on actual vs target comparison
The skill SHALL evaluate each metric's actual value against its target and set the status field to `hit`, `missed`, or `pending` accordingly.

#### Scenario: Actual value meets or exceeds target
- **WHEN** the actual value provided by the user is greater than or equal to the metric target
- **THEN** the metric status is set to `hit`

#### Scenario: Actual value is below target
- **WHEN** the actual value provided by the user is less than the metric target
- **THEN** the metric status is set to `missed`

#### Scenario: Actual value not yet available
- **WHEN** the user indicates that actuals are not yet available for a metric
- **THEN** the metric status is set to `pending`

### Requirement: oprim-review SHALL include decision-quality follow-up actions
Each review entry SHALL contain an Actions checklist that includes entries to record the verdict (done or killed), update affected PDRs, and re-sequence impacted bets.

#### Scenario: Review entry contains standard follow-up actions
- **WHEN** a KPI review entry is created
- **THEN** it includes an Actions checklist with items for recording the verdict, updating PDRs, and re-sequencing impacted bets

### Requirement: Post-review workflow SHALL update PDR status when outcomes invalidate policy
When review outcomes invalidate or supersede a referenced PDR, the workflow SHALL update that PDR's `## Status` (for example to `Superseded by PDR-YYY`).

#### Scenario: PDR status updated after invalidating outcome
- **WHEN** review decision quality notes indicate a referenced PDR is no longer valid
- **THEN** the PDR file's Status field is updated to reflect supersession or deprecation

### Requirement: Post-review sequencing SHALL follow outcome-based recommendations
After review, sequence validation SHALL surface sequencing moves based on outcomes: defer follow-on bets when metrics missed, unlock dependents when metrics hit, move bets to backlog when kill criteria triggered.

#### Scenario: Missed metrics suggest deferral
- **WHEN** a review records one or more metrics as `missed`
- **THEN** sequence validation may recommend moving dependent bets from `next` to `later` until root cause is addressed

#### Scenario: Hit metrics suggest unlocking dependents
- **WHEN** a review records metrics as `hit` and dependent bets list the reviewed bet in `blocked_by`
- **THEN** sequence validation may recommend promoting those bets when other preconditions are satisfied

#### Scenario: Kill criteria triggered suggests backlog
- **WHEN** review outcomes match a bet's documented kill criteria
- **THEN** sequence validation may recommend moving associated bets to `backlog`
