## ADDED Requirements

### Rule: INV-MEASURE-01 The core package's `dependencies` contain no cloud or warehouse SDK; a measurement adapter loads its SDK lazily, only when a metric with its `source.type` executes
- enforced-by: packages/cli/src/__tests__/measure-adapters.test.ts
- source: BET-093

### Rule: INV-MEASURE-02 A missing adapter SDK or credential never fails `oprim measure`, `oprim validate` or any other command: the metric is reported `pending` with an install or configure hint
- enforced-by: packages/cli/src/__tests__/measure-adapters.test.ts
- source: BET-093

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
