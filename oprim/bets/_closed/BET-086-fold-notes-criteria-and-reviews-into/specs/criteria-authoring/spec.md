## MODIFIED Requirements

### Requirement: The system SHALL provide the oprim-criteria skill to create criteria contracts
The system SHALL provide the `oprim-criteria` skill that creates or appends to the `outcomes:` block in the frontmatter of `oprim/bets/BET-NNN-<slug>/bet.md`, populating metric entries with source mapping for Amplitude or BigQuery. Each entry SHALL carry the fields a `criteria.yaml` metric used to: `id`, `name`, `baseline`, `target`, `timeframe`, `launch_date`, `source` and optional `segment`. The skill SHALL NOT create a `criteria.yaml` file and SHALL edit no frontmatter key other than `outcomes`.

#### Scenario: Create the outcomes block for an existing bet
- **WHEN** a user invokes the `oprim-criteria` skill with a bet ID and provides metric name, baseline, target, timeframe, and source type
- **THEN** the bet's frontmatter gains an `outcomes:` list with one valid metric entry
- **AND** `status`, `lane`, `rank` and `blocked_by` are unchanged and no `criteria.yaml` is written

#### Scenario: Append a metric to an existing outcomes block
- **WHEN** the `oprim-criteria` skill is invoked for a bet that already has an `outcomes:` block
- **THEN** the new metric entry is appended to the list without changing prior entries

### Requirement: oprim-criteria SHALL support Amplitude and BigQuery source types
The skill SHALL accept `amplitude` or `bigquery` as source types and SHALL emit the correct source mapping structure for each inside the metric's `outcomes:` entry.

#### Scenario: Add an Amplitude-backed metric
- **WHEN** the user specifies source type `amplitude` with an event name and aggregation
- **THEN** the outcomes entry contains a valid `source.type: amplitude` block with `event`, `aggregation`, and optional `denominator_event` fields

#### Scenario: Add a BigQuery-backed metric
- **WHEN** the user specifies source type `bigquery` with a table, metric column, filter, and aggregation
- **THEN** the outcomes entry contains a valid `source.type: bigquery` block with `table`, `metric_column`, `filter`, and `aggregation` fields

### Requirement: oprim-criteria SHALL validate that the target bet exists
The skill SHALL verify that the bet is open under `oprim/bets/` before editing its frontmatter.

#### Scenario: Bet directory does not exist
- **WHEN** the user invokes the `oprim-criteria` skill with a BET ID that matches no directory under `oprim/bets/`
- **THEN** the skill reports that the bet was not found and advises the user to use the `oprim-bet` skill first
