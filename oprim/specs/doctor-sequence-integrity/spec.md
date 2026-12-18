## Requirements

### Requirement: Validate warns when now-lane exceeds WIP limit
Validate SHALL count open bets with `lane: now` and compare the count against `sequencing.wip_limits.now` in `oprim/config.yaml`. If the count exceeds the limit, validate SHALL emit a non-required warning check.

#### Scenario: WIP limit violated
- **WHEN** `oprim validate` runs with `sequencing.wip_limits.now: 2` and three open bets have `lane: now`
- **THEN** validate outputs a non-required warning: `sequence: WIP limit exceeded (3 active, limit 2)`

#### Scenario: WIP limit not exceeded
- **WHEN** one open bet has `lane: now` and the limit is 2
- **THEN** no WIP limit warning appears in validate output

### Requirement: Validate warns on dangling blocked_by references
Validate SHALL check that every unqualified `blocked_by` entry in an open bet's frontmatter names a bet that exists under `oprim/bets/` or `oprim/bets/_closed/`. Unknown IDs SHALL produce a non-required warning. A reference to a closed bet is valid.

#### Scenario: blocked_by references a non-existent bet
- **WHEN** an open bet has `blocked_by: [BET-999]` and no `BET-999` directory exists
- **THEN** validate outputs a non-required warning: `sequence: dangling blocked_by reference BET-999`

#### Scenario: blocked_by references a closed bet
- **WHEN** a bet has `blocked_by: [BET-005]` and BET-005 is under `oprim/bets/_closed/`
- **THEN** no dangling-reference warning is emitted for that entry

### Requirement: Validate SHALL hand qualified sequence references to the cross-product check instead of flagging them as dangling
The dangling `blocked_by` check SHALL apply only to unqualified IDs. An entry matching `<source>:<ID>` SHALL NOT be checked against local bets; it is resolved by the cross-product reference check (see `cross-product-references`). An entry that YAML parsed as a map (e.g. `checkout: BET-012`, with a space) SHALL produce a non-required warning suggesting the unspaced form.

#### Scenario: blocked_by holds a qualified cross-product reference
- **WHEN** a bet has `blocked_by: [checkout:BET-012]`
- **THEN** no `sequence: dangling blocked_by reference` warning is emitted and the cross-product check resolves it

#### Scenario: Reference written with a space
- **WHEN** a bet has `blocked_by: [checkout: BET-012]`
- **THEN** validate outputs a non-required warning `sequence: BET-NNN blocked_by entry parsed as a map — write it as checkout:BET-012`

### Requirement: Validate SHALL validate bet frontmatter as a required check
Validate SHALL report as required failures: a bet directory without `bet.md`; missing or unparseable frontmatter; a `status` outside `exploring|decided|done|killed`; a `decided` bet without a `lane` in `now|next|later|backlog` or without an integer `rank`; a `decided` bet whose `## Kill criteria / rollback trigger` section is missing or still the template placeholder; an `outcomes:` block that is not a list of metric entries each with `id`, `name`, `baseline`, `target`, `timeframe` and a `source.type` of `amplitude` or `bigquery`. A closed or exploring bet that carries `lane` or `rank` SHALL be a non-required warning. A `blocked_by` cycle among open bets SHALL be a non-required warning.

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
- **THEN** validate outputs a non-required warning naming the cycle `BET-020 → BET-021 → BET-020`
