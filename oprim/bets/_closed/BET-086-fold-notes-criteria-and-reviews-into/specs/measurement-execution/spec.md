## MODIFIED Requirements

### Requirement: The system SHALL write a run result file after execution
After executing all metrics, the system SHALL write `oprim/bets/BET-NNN-<slug>/measurements/run-YYYY-MM-DD.yaml` containing bet ID, run date, and per-metric results with actual, status, source, and optional notes. The run file is generated output; the system SHALL NOT write actuals into `bet.md`.

#### Scenario: Write run result with mixed outcomes
- **WHEN** execution completes with some metrics hitting target and some missing
- **THEN** `run-YYYY-MM-DD.yaml` contains an entry for every metric in the bet's `outcomes:` block with correct `status` values: `hit` (actual ≥ target), `missed` (actual < target), or `pending` (no actual available)
- **AND** `bet.md` is unchanged

#### Scenario: Overwrite existing run result for same date
- **WHEN** a run result file for today's date already exists
- **THEN** the command overwrites it with the new results

### Requirement: The system SHALL execute metrics sequentially, not in parallel
To avoid burst rate-limit failures, the system SHALL run one metric query at a time, waiting for each to complete before starting the next.

#### Scenario: Sequential execution order
- **WHEN** a bet's `outcomes:` block contains three metrics
- **THEN** the second metric's API call is not initiated until the first has completed or errored
