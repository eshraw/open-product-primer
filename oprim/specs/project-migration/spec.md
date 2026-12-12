## Requirements

### Requirement: oprim SHALL provide a migrate command to rename primer/ to oprim/
The system SHALL provide `oprim migrate` that detects a `primer/` directory at the project root and renames it to `oprim/` in place, enabling existing repos to upgrade without manual file moves.

#### Scenario: Migrate a repo with an existing primer/ directory
- **WHEN** `primer/` exists and `oprim/` does not
- **THEN** `oprim migrate` renames `primer/` to `oprim/`
- **AND** reports each moved path
- **AND** exits with code 0

#### Scenario: Migrate when oprim/ already exists
- **WHEN** `oprim/` already exists at the project root
- **THEN** `oprim migrate` reports "oprim/ already exists — nothing to migrate" and exits with code 0

#### Scenario: Migrate when neither directory exists
- **WHEN** neither `primer/` nor `oprim/` exists
- **THEN** `oprim migrate` reports "No primer/ directory found — run `oprim init` to create oprim/" and exits with code 1

### Requirement: oprim migrate SHALL be a no-op safe to run multiple times
Running `oprim migrate` on an already-migrated repo (no `primer/`, already v4) SHALL not fail or corrupt state.

#### Scenario: Re-run migrate on an already-migrated repo
- **WHEN** `oprim/` exists, `primer/` does not, and the workspace is already on the v4 layout
- **THEN** `oprim migrate` exits cleanly with an informational message and makes no filesystem changes

### Requirement: oprim migrate --specs SHALL rewrite legacy current-truth specs to the canonical format losslessly
`oprim migrate --specs` SHALL scan `oprim/specs/*/spec.md`, and for each legacy file, rewrite it as preamble + one `## Requirements` section containing the same `### Requirement:` blocks in the same order, with block bodies byte-identical. It SHALL write a file only after checking that the requirement count and the normalized content of every block match before and after; on any mismatch it SHALL leave that file untouched and report it. Canonical files SHALL NOT be modified. The existing `primer/` → `oprim/` behaviour of `oprim migrate` without `--specs` SHALL be unchanged.

#### Scenario: Migrate a legacy file
- **GIVEN** legacy `bet-archiving` with 4 requirements under `## ADDED Requirements`
- **WHEN** the user runs `oprim migrate --specs`
- **THEN** `bet-archiving/spec.md` has one `## Requirements` section with the same 4 blocks, bodies unchanged
- **AND** the command reports `migrated bet-archiving (4 requirements)`

#### Scenario: Mixed ADDED and MODIFIED sections
- **GIVEN** legacy `sequence-view-scaffold` with blocks under both `## ADDED Requirements` and `## MODIFIED Requirements`
- **WHEN** the user runs `oprim migrate --specs`
- **THEN** all its blocks appear once under `## Requirements`, in file order
- **AND** a block whose header appears in both sections is kept once, using the MODIFIED version, and is listed in the report

#### Scenario: Idempotent
- **GIVEN** every spec is already canonical
- **WHEN** the user runs `oprim migrate --specs`
- **THEN** no file changes and it reports `0 legacy specs`

#### Scenario: Plain migrate unchanged
- **WHEN** the user runs `oprim migrate` without `--specs` in a repo that already has `oprim/`
- **THEN** it prints `oprim/ already exists — nothing to migrate.` exactly as before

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

### Requirement: oprim migrate SHALL fold notes, criteria contracts and reviews into bet files losslessly
When a workspace has `oprim/notes/`, any bet `criteria.yaml`, or `oprim/reviews/`, `oprim migrate` SHALL convert them: each `NOTE-NNN` becomes a new bet with `status: exploring`, the next free `BET-NNN` ID (assigned in NOTE ID order), its title, and its body under `## Why now` (the note's tags kept as a `- Tags:` line under `## Notes`); each bet's `criteria.yaml` `metrics:` list becomes that bet's `outcomes:` frontmatter block, entry for entry; each `oprim/reviews/YYYY-MM-DD-BET-NNN-*.md` becomes a `### YYYY-MM-DD KPI review` entry under the bet's `## Outcome` section, in date order. Every `NOTE-NNN` reference in a bet's body, a note's `Bets:` line or a `<source>:NOTE-NNN` reference in this workspace SHALL be rewritten to the new BET ID. The emptied `oprim/notes/` and `oprim/reviews/` directories and the converted `criteria.yaml` files SHALL be removed.

#### Scenario: Note becomes an exploring bet
- **GIVEN** the highest bet ID is BET-096 and `oprim/notes/` holds NOTE-001 and NOTE-002
- **WHEN** `oprim migrate` runs
- **THEN** NOTE-001 becomes `oprim/bets/BET-097-<slug>/bet.md` and NOTE-002 becomes BET-098, both with `status: exploring` and the note body under `## Why now`
- **AND** a bet whose `## Links` named NOTE-002 now names BET-098

#### Scenario: criteria.yaml becomes the outcomes block
- **WHEN** `oprim/bets/BET-030-foo/criteria.yaml` has two metrics and `oprim migrate` runs
- **THEN** BET-030's frontmatter has an `outcomes:` list equal to those two metrics, and `criteria.yaml` is gone

#### Scenario: Review becomes an Outcome entry
- **WHEN** `oprim/reviews/2026-03-01-BET-030-kpi.md` exists and `oprim migrate` runs
- **THEN** BET-030's `bet.md` (open or closed) has a `### 2026-03-01 KPI review` entry under `## Outcome` holding the review's body

### Requirement: The notes/criteria/reviews migration SHALL verify its plan and write nothing on mismatch
`oprim migrate` SHALL build the whole conversion in memory and verify it before writing: every note, metric and review appears exactly once in the result; every converted bet's existing frontmatter keys and body text are unchanged apart from the added `outcomes:` block, the `## Outcome` entries and rewritten NOTE references; no NOTE reference is left unresolved. A review naming a bet that does not exist, an unparseable `criteria.yaml`, or a bet with both `criteria.yaml` and an `outcomes:` block SHALL be reported as a problem, and no file SHALL be written while any problem remains.

#### Scenario: Review for an unknown bet
- **WHEN** `oprim/reviews/2026-03-01-BET-404-kpi.md` names a bet that does not exist
- **THEN** `oprim migrate` reports the orphan review, writes nothing and exits non-zero

#### Scenario: Re-running after success
- **WHEN** `oprim migrate` runs on a workspace that has no `oprim/notes/`, no `criteria.yaml` and no `oprim/reviews/`
- **THEN** it reports nothing to migrate and changes no file

### Requirement: doctor and validate SHALL point legacy notes, criteria and reviews at oprim migrate
When `oprim/notes/`, a bet `criteria.yaml` or `oprim/reviews/` exists locally, `oprim doctor` and `oprim validate` SHALL report a required failure naming the paths and telling the user to run `oprim migrate`.

#### Scenario: Leftover criteria.yaml
- **WHEN** `oprim/bets/BET-030-foo/criteria.yaml` exists and `oprim validate` runs
- **THEN** it reports a required failure naming that file and `oprim migrate`, and exits non-zero
