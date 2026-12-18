## Invariants

### Rule: INV-MEASURE-01 The core package's `dependencies` contain no cloud or warehouse SDK; a measurement adapter loads its SDK lazily, only when a metric with its `source.type` executes
- enforced-by: packages/cli/src/__tests__/measure-adapters.test.ts
- source: BET-093

### Rule: INV-MEASURE-02 A missing adapter SDK or credential never fails `oprim measure`, `oprim validate` or any other command: the metric is reported `pending` with an install or configure hint
- enforced-by: packages/cli/src/__tests__/measure-adapters.test.ts
- source: BET-093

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

### Requirement: `oprim measure` SHALL pick a measurement adapter by the metric's `source.type`
Each source type (`amplitude`, `bigquery`, `databricks`, `manual`) has one adapter in `lib/measure-adapters/`, registered in one table that names its definition file extension, the env vars it needs and the optional npm package it loads. `lib/measure-run.ts` SHALL go through that table and hold no per-source branch.

#### Scenario: Mixed sources in one bet
- **GIVEN** a bet whose `outcomes:` has one `amplitude`, one `bigquery` and one `databricks` metric
- **WHEN** the user runs `oprim measure BET-NNN`
- **THEN** each metric is generated and executed by its own adapter, one at a time, and all three appear in `run-YYYY-MM-DD.yaml`

### Requirement: Warehouse SDKs SHALL be optional peer dependencies that the user installs
`@google-cloud/bigquery` and `@databricks/sql` SHALL be listed in `peerDependencies` with `peerDependenciesMeta.<name>.optional: true`, and SHALL NOT appear in `dependencies`. Amplitude SHALL use the built-in `fetch` and needs no package.

#### Scenario: Core install pulls no warehouse SDK
- **WHEN** a user runs `npm install @open-product-primer/cli`
- **THEN** neither `@google-cloud/bigquery` nor `@databricks/sql` is installed

#### Scenario: SDK not installed
- **GIVEN** a `bigquery` metric with `GOOGLE_APPLICATION_CREDENTIALS` set and `@google-cloud/bigquery` not installed
- **WHEN** the user runs `oprim measure BET-NNN`
- **THEN** the metric is recorded `pending` with the note `@google-cloud/bigquery not installed — run: npm i -D @google-cloud/bigquery`, the other metrics still run, and the command exits as it would for any pending metric

### Requirement: The system SHALL execute Databricks measurement definitions and return actuals
For each `databricks-<metric_id>.sql` in the bet's `measurements/`, the system SHALL run the SQL on a Databricks SQL warehouse through `@databricks/sql`, using `DATABRICKS_HOST`, `DATABRICKS_HTTP_PATH` and `DATABRICKS_TOKEN` from the environment, and record the first-row first-column scalar as the actual.

#### Scenario: Execute a Databricks query
- **WHEN** `oprim measure BET-NNN` runs with the three Databricks env vars set, `@databricks/sql` installed and a `databricks-<id>.sql` file
- **THEN** the system runs the statement, reads the first-row scalar and records it as the `actual`

#### Scenario: Missing Databricks credentials
- **WHEN** any of `DATABRICKS_HOST`, `DATABRICKS_HTTP_PATH` or `DATABRICKS_TOKEN` is unset and a metric has `source.type: databricks`
- **THEN** the metric is recorded `pending` with a note naming the missing variables, and no connection is attempted

### Requirement: `oprim validate` SHALL report each used adapter's SDK and credentials as `info` checks
For every `source.type` used in an open bet's `outcomes:`, `validate` SHALL report whether its credentials are set and its optional package resolves. These checks are `info: true` and never fail a run, even with `--ci`.

#### Scenario: Databricks metric on a laptop without the SDK
- **GIVEN** an open bet with a `databricks` metric and `@databricks/sql` not installed
- **WHEN** the user runs `oprim validate --ci`
- **THEN** an `info` line says `@databricks/sql` is not installed, with the install command, and the run still passes
