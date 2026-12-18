## MODIFIED Requirements

### Requirement: The system SHALL generate Amplitude measurement definitions from criteria entries
For each entry in the bet's `outcomes:` frontmatter block with `source.type: amplitude`, the system SHALL write a JSON measurement definition to `oprim/bets/BET-NNN-<slug>/measurements/amplitude-<metric_id>.json` containing the chart type, events, aggregation, segment filters, and computed date window. A bet with no `outcomes:` block SHALL be reported as having nothing to measure.

#### Scenario: Generate Amplitude definition for a rate metric
- **WHEN** an outcomes entry has `source.type: amplitude`, a `denominator_event`, and a `launch_date`
- **THEN** the output JSON contains `chart_type: funnel`, both events in the `events` array, `aggregation`, and a `window` object with `start` and `end` dates derived from `launch_date` and `timeframe`

#### Scenario: Generate Amplitude definition for an absolute count metric
- **WHEN** an outcomes entry has `source.type: amplitude` and `denominator_event: null`
- **THEN** the output JSON contains the single event, the specified aggregation, and the computed date window

#### Scenario: Generate Amplitude definition with segment filter
- **WHEN** an outcomes entry has a non-null `segment` field
- **THEN** the output JSON includes the segment value in `segment_filters`

#### Scenario: Bet without an outcomes block
- **WHEN** `oprim measure BET-NNN` runs on a bet whose frontmatter has no `outcomes:` key
- **THEN** the command reports that the bet has no outcomes to measure, writes nothing and exits non-zero

### Requirement: The system SHALL generate BigQuery SQL measurement definitions from criteria entries
For each entry in the bet's `outcomes:` frontmatter block with `source.type: bigquery`, the system SHALL write a SQL file to `oprim/bets/BET-NNN-<slug>/measurements/bigquery-<metric_id>.sql` with a valid SELECT statement using the configured table, metric column, filter, aggregation, and date window.

#### Scenario: Generate BigQuery SQL for a sum metric
- **WHEN** an outcomes entry has `source.type: bigquery` with `aggregation: sum` and a `launch_date`
- **THEN** the output SQL contains `SELECT SUM(<metric_column>)`, a `FROM <table>` clause, a `WHERE` clause combining the configured filter and the date window, and a comment header with baseline, target, and window dates

#### Scenario: Generate BigQuery SQL for a rate metric with denominator
- **WHEN** an outcomes entry has `source.type: bigquery` with a non-null `denominator_query`
- **THEN** the output SQL computes a ratio using the denominator subquery

#### Scenario: Generate BigQuery SQL with count_distinct aggregation
- **WHEN** an outcomes entry has `aggregation: count_distinct`
- **THEN** the output SQL uses `COUNT(DISTINCT <metric_column>)`
