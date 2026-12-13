## Requirements

### Requirement: The system SHALL provide the oprim-criteria skill to create criteria contracts
The system SHALL provide the `oprim-criteria` skill that creates or appends to the `outcomes:` block in the frontmatter of `oprim/bets/BET-NNN-<slug>/bet.md`, populating metric entries with source mapping for Amplitude or BigQuery. Each entry SHALL carry the fields a `criteria.yaml` metric used to: `id`, `name`, `baseline`, `target`, `timeframe`, `launch_date`, `source` and optional `segment`. The skill SHALL NOT create a `criteria.yaml` file and SHALL edit no frontmatter key other than `outcomes`.

#### Scenario: Create the outcomes block for an existing bet
- **WHEN** a user invokes the `oprim-criteria` skill with a bet ID and provides metric name, baseline, target, timeframe, and source type
- **THEN** the bet's frontmatter gains an `outcomes:` list with one valid metric entry
- **AND** `status`, `lane`, `rank` and `blocked_by` are unchanged and no `criteria.yaml` is written

#### Scenario: Append a metric to an existing outcomes block
- **WHEN** the `oprim-criteria` skill is invoked for a bet that already has an `outcomes:` block
- **THEN** the new metric entry is appended to the list without changing prior entries

### Requirement: oprim-criteria SHALL validate that the target bet exists
The skill SHALL verify that the bet is open under `oprim/bets/` before editing its frontmatter.

#### Scenario: Bet directory does not exist
- **WHEN** the user invokes the `oprim-criteria` skill with a BET ID that matches no directory under `oprim/bets/`
- **THEN** the skill reports that the bet was not found and advises the user to use the `oprim-bet` skill first

### Requirement: Outcome metrics SHALL accept `amplitude`, `bigquery`, `databricks` or `manual` as `source.type`
`validateOutcomes()` SHALL accept exactly these four types. A `databricks` definition has the same fields as a `bigquery` one (`table`, `metric_column`, `filter`, `aggregation`, optional `denominator_query`); `amplitude` has `event` and `aggregation`; `manual` needs no definition. Definition fields are not validated here (unchanged behaviour).

#### Scenario: Databricks outcome entry
- **WHEN** a bet's `outcomes:` has `source.type: databricks` with `table`, `metric_column`, `filter` and `aggregation`
- **THEN** `oprim validate` reports the bet's frontmatter as valid

#### Scenario: Unknown source type
- **WHEN** a bet's `outcomes:` has `source.type: snowflake`
- **THEN** `oprim validate` reports a required failure listing the four accepted types
