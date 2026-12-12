## MODIFIED Requirements

### Requirement: Doctor SHALL validate bet frontmatter as a required check
Doctor and validate SHALL report as required failures: a bet directory without `bet.md`; missing or unparseable frontmatter; a `status` outside `exploring|decided|done|killed`; a `decided` bet without a `lane` in `now|next|later|backlog` or without an integer `rank`; a `decided` bet whose `## Kill criteria / rollback trigger` section is missing or still the template placeholder; an `outcomes:` block that is not a list of metric entries each with `id`, `name`, `baseline`, `target`, `timeframe` and a `source.type` of `amplitude` or `bigquery`. A closed or exploring bet that carries `lane` or `rank` SHALL be a non-required warning. A `blocked_by` cycle among open bets SHALL be a non-required warning.

#### Scenario: rank written as a string
- **WHEN** a decided bet has `rank: "10"`
- **THEN** `oprim validate` reports a required failure naming the bet file and the `rank` field

#### Scenario: Decided bet without a kill criterion
- **WHEN** a bet has `status: decided` and its kill-criteria section holds only the template placeholder
- **THEN** `oprim validate` reports a required failure naming the bet file and the missing kill criterion

#### Scenario: Exploring bet without a kill criterion is fine
- **WHEN** a bet has `status: exploring` and a placeholder kill criterion
- **THEN** no failure is reported for it

#### Scenario: Malformed outcomes block
- **WHEN** a bet's `outcomes:` entry has no `target`
- **THEN** `oprim validate` reports a required failure naming the bet file, the metric `id` and the missing field

#### Scenario: Dependency cycle
- **WHEN** open BET-020 has `blocked_by: [BET-021]` and open BET-021 has `blocked_by: [BET-020]`
- **THEN** doctor outputs a non-required warning naming the cycle `BET-020 → BET-021 → BET-020`
