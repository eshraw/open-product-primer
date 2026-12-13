## ADDED Requirements

### Requirement: Outcome metrics SHALL accept `amplitude`, `bigquery`, `databricks` or `manual` as `source.type`
`validateOutcomes()` SHALL accept exactly these four types. A `databricks` definition has the same fields as a `bigquery` one (`table`, `metric_column`, `filter`, `aggregation`, optional `denominator_query`); `amplitude` has `event` and `aggregation`; `manual` needs no definition. Definition fields are not validated here (unchanged behaviour).

#### Scenario: Databricks outcome entry
- **WHEN** a bet's `outcomes:` has `source.type: databricks` with `table`, `metric_column`, `filter` and `aggregation`
- **THEN** `oprim validate` reports the bet's frontmatter as valid

#### Scenario: Unknown source type
- **WHEN** a bet's `outcomes:` has `source.type: snowflake`
- **THEN** `oprim validate` reports a required failure listing the four accepted types

## REMOVED Requirements

### Requirement: oprim-criteria SHALL support Amplitude and BigQuery source types
