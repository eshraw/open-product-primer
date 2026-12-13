## ADDED Requirements

### Requirement: The system SHALL accept manual metrics that it reports as pending
An `outcomes:` entry MAY use `source.type: manual` with no `definition` when no analytics source can measure the metric. `oprim measure` SHALL write no definition file for it and report it with `status: pending` and the note "manual metric — record the actual in a KPI review". Its actual is recorded by hand in the bet's `## Outcome` KPI review.

#### Scenario: Measure a bet with a manual metric
- **GIVEN** BET-004's `outcomes:` has one metric with `source.type: manual`
- **WHEN** the user runs `oprim measure BET-004`
- **THEN** no definition file is written, and the run result lists that metric as `pending` with `source: manual`
