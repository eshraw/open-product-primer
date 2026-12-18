## MODIFIED Requirements

### Requirement: Doctor warns when now-lane exceeds WIP limit
Doctor SHALL count open bets with `lane: now` and compare the count against `sequencing.wip_limits.now` in `oprim/config.yaml`. If the count exceeds the limit, doctor SHALL emit a non-required warning check.

#### Scenario: WIP limit violated
- **WHEN** `oprim doctor` runs with `sequencing.wip_limits.now: 2` and three open bets have `lane: now`
- **THEN** doctor outputs a non-required warning: `sequence: WIP limit exceeded (3 active, limit 2)`

#### Scenario: WIP limit not exceeded
- **WHEN** one open bet has `lane: now` and the limit is 2
- **THEN** no WIP limit warning appears in doctor output

### Requirement: Doctor warns on dangling blocked_by references
Doctor SHALL check that every unqualified `blocked_by` entry in an open bet's frontmatter names a bet that exists under `oprim/bets/` or `oprim/bets/_closed/`. Unknown IDs SHALL produce a non-required warning. A reference to a closed bet is valid.

#### Scenario: blocked_by references a non-existent bet
- **WHEN** an open bet has `blocked_by: [BET-999]` and no `BET-999` directory exists
- **THEN** doctor outputs a non-required warning: `sequence: dangling blocked_by reference BET-999`

#### Scenario: blocked_by references a closed bet
- **WHEN** a bet has `blocked_by: [BET-005]` and BET-005 is under `oprim/bets/_closed/`
- **THEN** no dangling-reference warning is emitted for that entry

### Requirement: Doctor SHALL hand qualified sequence references to the cross-product check instead of flagging them as dangling
The dangling `blocked_by` check SHALL apply only to unqualified IDs. An entry matching `<source>:<ID>` SHALL NOT be checked against local bets; it is resolved by the cross-product reference check (see `cross-product-references`). An entry that YAML parsed as a map (e.g. `checkout: BET-012`, with a space) SHALL produce a non-required warning suggesting the unspaced form.

#### Scenario: blocked_by holds a qualified cross-product reference
- **WHEN** a bet has `blocked_by: [checkout:BET-012]`
- **THEN** no `sequence: dangling blocked_by reference` warning is emitted and the cross-product check resolves it

#### Scenario: Reference written with a space
- **WHEN** a bet has `blocked_by: [checkout: BET-012]`
- **THEN** doctor outputs a non-required warning `sequence: BET-NNN blocked_by entry parsed as a map — write it as checkout:BET-012`

## ADDED Requirements

### Requirement: Doctor SHALL validate bet frontmatter as a required check
Doctor and validate SHALL report as required failures: a bet directory without `bet.md`; missing or unparseable frontmatter; a `status` outside `decided|done|killed`; a `decided` bet without a `lane` in `now|next|later|backlog` or without an integer `rank`. A closed bet that still carries `lane` or `rank` SHALL be a non-required warning. A `blocked_by` cycle among open bets SHALL be a non-required warning.

#### Scenario: rank written as a string
- **WHEN** a decided bet has `rank: "10"`
- **THEN** `oprim validate` reports a required failure naming the bet file and the `rank` field

#### Scenario: Dependency cycle
- **WHEN** open BET-020 has `blocked_by: [BET-021]` and open BET-021 has `blocked_by: [BET-020]`
- **THEN** doctor outputs a non-required warning naming the cycle `BET-020 → BET-021 → BET-020`

## REMOVED Requirements

### Requirement: Doctor warns on dangling unlocks references
