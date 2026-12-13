## Requirements

### Requirement: The system SHALL execute Amplitude measurement definitions and return actuals
For each `amplitude-<metric_id>.json` in `primer/bets/BET-NNN/measurements/`, the system SHALL call the Amplitude Chart API using `AMPLITUDE_API_KEY` from the environment and return the computed actual value.

#### Scenario: Execute a funnel measurement against Amplitude
- **WHEN** `oprim measure BET-NNN` is run with valid `AMPLITUDE_API_KEY` and a `amplitude-<id>.json` definition with `chart_type: funnel`
- **THEN** the system calls the Amplitude API, receives the funnel conversion rate, and records it as the `actual` for that metric

#### Scenario: Missing AMPLITUDE_API_KEY
- **WHEN** `AMPLITUDE_API_KEY` is not set and at least one metric has `source.type: amplitude`
- **THEN** the command reports which metrics were skipped and sets their status to `pending` in the run result

#### Scenario: Amplitude API error
- **WHEN** the Amplitude API returns a non-2xx response
- **THEN** the command records the metric status as `pending`, logs the error response, and continues to the next metric

### Requirement: The system SHALL execute BigQuery measurement definitions and return actuals
For each `bigquery-<metric_id>.sql` in `primer/bets/BET-NNN/measurements/`, the system SHALL run the SQL against BigQuery using `GOOGLE_APPLICATION_CREDENTIALS` from the environment and return the first-row scalar result as the actual value.

#### Scenario: Execute a BigQuery sum query
- **WHEN** `oprim measure BET-NNN` is run with valid BigQuery credentials and a `bigquery-<id>.sql` file
- **THEN** the system submits the job, polls until complete, reads the first-row first-column scalar, and records it as the `actual`

#### Scenario: Missing GOOGLE_APPLICATION_CREDENTIALS
- **WHEN** `GOOGLE_APPLICATION_CREDENTIALS` is not set and at least one metric has `source.type: bigquery`
- **THEN** the command reports which metrics were skipped and sets their status to `pending` in the run result

#### Scenario: BigQuery job failure
- **WHEN** the BigQuery job fails or returns zero rows
- **THEN** the command records the metric status as `pending`, logs the error, and continues to the next metric

### Requirement: The system SHALL write a run result file after execution
After executing all metrics, the system SHALL write `oprim/bets/BET-NNN-<slug>/measurements/run-YYYY-MM-DD.yaml` containing bet ID, run date, and per-metric results with actual, status, source, and optional notes. The run file is generated output; the system SHALL NOT write actuals into `bet.md`.

#### Scenario: Write run result with mixed outcomes
- **WHEN** execution completes with some metrics hitting target and some missing
- **THEN** `run-YYYY-MM-DD.yaml` contains an entry for every metric in the bet's `outcomes:` block with correct `status` values: `hit` (actual ≥ target), `missed` (actual < target), or `pending` (no actual available)
- **AND** `bet.md` is unchanged

#### Scenario: Overwrite existing run result for same date
- **WHEN** a run result file for today's date already exists
- **THEN** the command overwrites it with the new results

### Requirement: The system SHALL support --dry-run to generate definitions without executing
When `--dry-run` is passed, the system SHALL generate measurement definition files and exit without calling any external API.

#### Scenario: Dry run skips API calls
- **WHEN** `oprim measure BET-NNN --dry-run` is run
- **THEN** definition files are written to `measurements/` but no API calls are made and no `run-*.yaml` is written

### Requirement: The system SHALL execute metrics sequentially, not in parallel
To avoid burst rate-limit failures, the system SHALL run one metric query at a time, waiting for each to complete before starting the next.

#### Scenario: Sequential execution order
- **WHEN** a bet's `outcomes:` block contains three metrics
- **THEN** the second metric's API call is not initiated until the first has completed or errored

### Requirement: The system SHALL accept manual metrics that it reports as pending
An `outcomes:` entry MAY use `source.type: manual` with no `definition` when no analytics source can measure the metric. `oprim measure` SHALL write no definition file for it and report it with `status: pending` and the note "manual metric — record the actual in a KPI review". Its actual is recorded by hand in the bet's `## Outcome` KPI review.

#### Scenario: Measure a bet with a manual metric
- **GIVEN** BET-004's `outcomes:` has one metric with `source.type: manual`
- **WHEN** the user runs `oprim measure BET-004`
- **THEN** no definition file is written, and the run result lists that metric as `pending` with `source: manual`
