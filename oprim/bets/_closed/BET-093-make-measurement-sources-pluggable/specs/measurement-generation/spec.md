## ADDED Requirements

### Requirement: The system SHALL generate Databricks SQL measurement definitions from outcomes entries
For each `outcomes:` entry with `source.type: databricks`, the system SHALL write `oprim/bets/BET-NNN-<slug>/measurements/databricks-<metric_id>.sql`, a SELECT in Databricks SQL that uses the definition's `table`, `metric_column`, `filter`, `aggregation`, optional `denominator_query` and the date window. The definition has the same fields as a `bigquery` one.

#### Scenario: Generate Databricks SQL for a sum metric
- **WHEN** an outcomes entry has `source.type: databricks` with `aggregation: sum` and a `launch_date`
- **THEN** the output SQL contains `SELECT SUM(<metric_column>)`, `FROM <table>`, a `WHERE` clause combining the filter and the date window, and a comment header with baseline, target and window dates

#### Scenario: Generate Databricks SQL with count_distinct aggregation
- **WHEN** an outcomes entry has `source.type: databricks` and `aggregation: count_distinct`
- **THEN** the output SQL uses `COUNT(DISTINCT <metric_column>)`
