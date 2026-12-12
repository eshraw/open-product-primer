## ADDED Requirements

### Requirement: oprim migrate SHALL convert a v3 workspace to bet frontmatter losslessly
When `oprim/sequence.yaml`, `oprim/bets/pending/` or `oprim/bets/archived/` exists, `oprim migrate` SHALL convert the workspace to the v4 layout: `pending/<dir>` → `bets/<dir>`, `archived/<dir>` → `bets/_closed/<dir>`, `bet-decision.md` → `bet.md`, with frontmatter derived as follows. `status` is `done` for archived bets, `killed` for any bet whose body says `- Decision: Kill` (moved to `_closed/` if pending), else `decided`. `lane` is the bet's `sequence.yaml` bucket. `rank` is (position in bucket + 1) × 10. `blocked_by` is the bet's `blocked_by` united with every bet whose `unlocks` lists it. A pending, non-killed bet absent from `sequence.yaml` SHALL get `lane: backlog` ranked after the listed bets, and SHALL be reported. `requires_pdrs` SHALL be united into the bet's `## Links` `PDRs:` line. The `- Decision:` line and OKF frontmatter fields SHALL be removed from bodies. In-body paths under `oprim/bets/pending/` and `oprim/bets/archived/` SHALL be rewritten to the new locations. `wip_limits.now` SHALL move to `oprim/config.yaml` `sequencing.wip_limits.now` (the `sequence.yaml` value wins). The `okf:` config key SHALL be removed. `sequence.yaml`, `sequence-view.md`, `decisions-view.md`, `index.md` and the generated view scripts SHALL be deleted.

#### Scenario: Migrate this repo's v3 workspace
- **GIVEN** a workspace with `sequence.yaml` (BET-085 in `now`, BET-086 first in `next`) and bets under `pending/` and `archived/`
- **WHEN** the user runs `oprim migrate`
- **THEN** `oprim/bets/BET-085-…/bet.md` has `status: decided`, `lane: now`, `rank: 10`
- **AND** `oprim/bets/BET-086-…/bet.md` has `lane: next`, `rank: 10`, `blocked_by: [BET-085]`
- **AND** every former `archived/` bet is under `oprim/bets/_closed/` with `status: done` or `status: killed`
- **AND** `oprim/sequence.yaml`, `oprim/sequence-view.md` and `oprim/decisions-view.md` no longer exist

#### Scenario: An unlocks entry without a matching blocked_by is preserved
- **GIVEN** BET-010 has `unlocks: [BET-011]` and BET-011 has `blocked_by: []`
- **WHEN** the user runs `oprim migrate`
- **THEN** BET-011's frontmatter has `blocked_by: [BET-010]`

#### Scenario: A killed bet still in pending is closed
- **GIVEN** `pending/BET-040-…/bet-decision.md` says `- Decision: Kill`
- **WHEN** the user runs `oprim migrate`
- **THEN** it is moved to `oprim/bets/_closed/BET-040-…/bet.md` with `status: killed` and listed in the report

#### Scenario: Already v4
- **GIVEN** no `sequence.yaml`, `bets/pending/` or `bets/archived/` exists
- **WHEN** the user runs `oprim migrate`
- **THEN** no file changes and it reports that the workspace is already on the v4 layout

### Requirement: oprim migrate SHALL verify the v4 plan before writing and write nothing on mismatch
The migration SHALL compute the full plan in memory and check it before touching disk: every `sequence.yaml` entry maps to exactly one bet directory; the board computed from the planned frontmatter equals the v3 board (same lanes, same order); every planned `blocked_by` contains the bet's v3 `blocked_by`; the number of bets is unchanged; and each body differs from the original only by the listed edits. If any check fails, the command SHALL write nothing, report every failure and exit non-zero.

#### Scenario: Orphan sequence.yaml entry aborts the migration
- **GIVEN** `sequence.yaml` lists BET-999 in `next` and no `BET-999` directory exists
- **WHEN** the user runs `oprim migrate`
- **THEN** no file is moved, written or deleted
- **AND** the command reports `sequence.yaml lists BET-999 but no bet directory exists` and exits with code 1

### Requirement: oprim update and oprim validate SHALL point a v3 workspace at oprim migrate
`oprim validate` and `oprim doctor` SHALL report a local v3 layout as a required failure whose fix hint is `oprim migrate`. `oprim update` SHALL print the same hint and SHALL NOT migrate implicitly.

#### Scenario: validate on an unmigrated workspace
- **WHEN** `oprim validate` runs in a workspace that still has `oprim/sequence.yaml`
- **THEN** it reports a required failure telling the user to run `oprim migrate` and exits non-zero

## MODIFIED Requirements

### Requirement: oprim migrate SHALL be a no-op safe to run multiple times
Running `oprim migrate` on an already-migrated repo (no `primer/`, already v4) SHALL not fail or corrupt state.

#### Scenario: Re-run migrate on an already-migrated repo
- **WHEN** `oprim/` exists, `primer/` does not, and the workspace is already on the v4 layout
- **THEN** `oprim migrate` exits cleanly with an informational message and makes no filesystem changes
